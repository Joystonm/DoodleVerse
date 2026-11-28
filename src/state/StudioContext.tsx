/**
 * Studio state.
 *
 * Holds the drawing, the brush, the selected canvas theme and style, and the
 * AI variations produced so far. Kept in a single context so that navigating
 * between the studio and the result page never loses the work.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { AiStyleId, CanvasTheme, Challenge, GenerationPhase, Stroke, ThemeId, ToolId } from '../types'
import { defaultOptions, getTheme } from '../data/canvasThemes'
import { AI_STYLES, buildTransformPrompt, getStyle } from '../data/aiStyles'
import { clampSize } from '../lib/brushes'
import { buildReferenceImage, compositeArtwork, renderDrawingCanvas, type ReferenceMode } from '../lib/exporter'
import {
  estimateCost,
  generateImages,
  getArea,
  getModel,
  hasApiKey,
  modelIsLegacy,
  type Provider,
} from '../lib/imageApi'
import { saveArtwork, clearSession, loadSession, saveSession } from '../lib/db'
import { consumeUsage, fetchUsage, limitMessage, type UsageState } from '../lib/usageLimit'
import {
  completeChallenge,
  recordArtworkSaved,
  recordDrawing,
  recordGeneration,
  syncAchievements,
  updateProgress,
} from '../lib/challengeEngine'

/** Fixed export resolution — independent of the on-screen canvas size. */
export const EXPORT_WIDTH = 1600
export const EXPORT_HEIGHT = 1200

export interface Brush {
  tool: ToolId
  color: string
  size: number
  opacity: number
}

export interface Variation {
  id: string
  styleId: AiStyleId
  styleName: string
  b64?: string
  url?: string
  revisedPrompt?: string
  error?: { code: string; message: string }
  createdAt: number
}

export interface ActiveChallenge {
  challenge: Challenge
  dateKey: string
  startedAt: number
}

/** The part of the studio that survives a refresh. */
interface StudioSession {
  themeId: ThemeId
  themeOptions: Record<string, string>
  styleId: AiStyleId
  strokes: Stroke[]
  variations: Variation[]
}

/** How long to wait after the last change before writing the session out. */
const SESSION_SAVE_DELAY = 500

interface StudioValue {
  /* theme */
  themeId: ThemeId
  theme: CanvasTheme
  themeOptions: Record<string, string>
  setTheme: (id: ThemeId) => void
  setThemeOption: (key: string, value: string) => void

  /* drawing */
  strokes: Stroke[]
  brush: Brush
  setBrush: (patch: Partial<Brush>) => void
  commitStroke: (stroke: Stroke) => void
  undo: () => void
  redo: () => void
  clearCanvas: () => void
  canUndo: boolean
  canRedo: boolean

  /* style */
  styleId: AiStyleId
  setStyle: (id: AiStyleId) => void
  referenceMode: ReferenceMode
  setReferenceMode: (mode: ReferenceMode) => void

  /* generation */
  variations: Variation[]
  generating: boolean
  generationLabel: string
  generationProgress: number
  /** Which real step of the generation is running. */
  generationPhase: GenerationPhase
  generationError: { title: string; detail: string; retryable: boolean; needsKey?: boolean } | null
  /** Returns true when at least one usable image was produced. */
  generate: (styleIds: AiStyleId[], countPerStyle?: number) => Promise<boolean>
  clearVariations: () => void
  estimatedCost: number
  /** The day's generation allowance, as the server counts it. */
  usage: UsageState | null

  /* gallery */
  saveToGallery: (title?: string) => Promise<string | null>
  /** Reopen a saved artwork in the studio so it can be re-rendered in another style. */
  loadArtwork: (artwork: {
    themeId: ThemeId
    themeOptions: Record<string, string>
    strokes: Stroke[]
    styleId: AiStyleId
  }) => void

  /* challenge session */
  activeChallenge: ActiveChallenge | null
  startChallenge: (challenge: Challenge, dateKey: string) => void
  endChallenge: (timeSpentMs: number) => void

  /* misc */
  toast: string | null
  showToast: (message: string) => void
  reset: () => void
}

const StudioContext = createContext<StudioValue | null>(null)

/** Supported output aspect ratios, in the API's order of preference. */
const ASPECT_RATIOS: { value: string; ratio: number }[] = [
  { value: '1:1', ratio: 1 },
  { value: '4:3', ratio: 4 / 3 },
  { value: '3:2', ratio: 3 / 2 },
  { value: '16:9', ratio: 16 / 9 },
  { value: '21:9', ratio: 21 / 9 },
  { value: '3:4', ratio: 3 / 4 },
  { value: '2:3', ratio: 2 / 3 },
  { value: '9:16', ratio: 9 / 16 },
]

function closestAspectRatio(w: number, h: number): string {
  const target = w / h
  let best = ASPECT_RATIOS[0]
  let bestDelta = Infinity
  for (const option of ASPECT_RATIOS) {
    const delta = Math.abs(Math.log(option.ratio / target))
    if (delta < bestDelta) {
      bestDelta = delta
      best = option
    }
  }
  return best.value
}

let uid = 0
function nextId(prefix: string): string {
  uid += 1
  return `${prefix}_${Date.now().toString(36)}_${uid.toString(36)}`
}

export function StudioProvider({ children }: { children: ReactNode }) {
  const [themeId, setThemeIdState] = useState<ThemeId>('parchment')
  const [themeOptions, setThemeOptions] = useState<Record<string, string>>(() => defaultOptions(getTheme('parchment')))

  const [strokes, setStrokes] = useState<Stroke[]>([])
  const strokesRef = useRef<Stroke[]>([])
  strokesRef.current = strokes
  const pastRef = useRef<Stroke[][]>([])
  const futureRef = useRef<Stroke[][]>([])
  const [, forceHistoryUpdate] = useState(0)

  /**
   * The single place strokes change.
   *
   * History is kept in refs and mutated *outside* the state updater — React
   * Strict Mode double-invokes updater functions, which would otherwise push
   * the same snapshot onto the undo stack twice and break undo.
   */
  const applyStrokes = useCallback((next: Stroke[]) => {
    strokesRef.current = next
    setStrokes(next)
  }, [])

  const [brush, setBrushState] = useState<Brush>({
    tool: 'pen',
    color: getTheme('parchment').defaultColor,
    size: 6,
    opacity: 1,
  })

  const [styleId, setStyleId] = useState<AiStyleId>('cartoon3d')
  const setStyle = useCallback((id: AiStyleId) => setStyleId(id), [])
  const [referenceMode, setReferenceMode] = useState<ReferenceMode>('subject')

  const [variations, setVariations] = useState<Variation[]>([])
  const [generating, setGenerating] = useState(false)
  const [generationLabel, setGenerationLabel] = useState('')
  const [generationProgress, setGenerationProgress] = useState(0)
  const [generationPhase, setGenerationPhase] = useState<GenerationPhase>('capture')
  const [generationError, setGenerationError] = useState<StudioValue['generationError']>(null)

  const [activeChallenge, setActiveChallenge] = useState<ActiveChallenge | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  /** The day's generation allowance, counted on the server. */
  const [usage, setUsage] = useState<UsageState | null>(null)

  const theme = useMemo(() => getTheme(themeId), [themeId])

  /* ---------------- daily allowance ---------------- */

  // Ask the server how many generations are left today. The count lives
  // there, keyed by the visitor's address, so it survives anything the
  // browser can do.
  useEffect(() => {
    let cancelled = false
    void fetchUsage().then((state) => {
      if (!cancelled) setUsage(state)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((t) => (t === message ? null : t)), 3200)
  }, [])

  /* ---------------- theme ---------------- */

  const setTheme = useCallback((id: ThemeId) => {
    const next = getTheme(id)
    setThemeIdState(id)
    setThemeOptions(defaultOptions(next))
    setBrushState((b) => ({ ...b, color: next.defaultColor }))
  }, [])

  const setThemeOption = useCallback((key: string, value: string) => {
    setThemeOptions((opts) => ({ ...opts, [key]: value }))
  }, [])

  /* ---------------- drawing history ---------------- */

  const commitStroke = useCallback(
    (stroke: Stroke) => {
      const current = strokesRef.current
      pastRef.current.push(current)
      if (pastRef.current.length > 120) pastRef.current.shift()
      futureRef.current = []
      applyStrokes([...current, stroke])
      updateProgress((p) => recordDrawing(p, themeId))
      forceHistoryUpdate((v) => v + 1)
    },
    [themeId, applyStrokes],
  )

  const undo = useCallback(() => {
    const previous = pastRef.current.pop()
    if (!previous) return
    futureRef.current.unshift(strokesRef.current)
    applyStrokes(previous)
    forceHistoryUpdate((v) => v + 1)
  }, [applyStrokes])

  const redo = useCallback(() => {
    const next = futureRef.current.shift()
    if (!next) return
    pastRef.current.push(strokesRef.current)
    applyStrokes(next)
    forceHistoryUpdate((v) => v + 1)
  }, [applyStrokes])

  const clearCanvas = useCallback(() => {
    const current = strokesRef.current
    if (current.length === 0) return
    pastRef.current.push(current)
    futureRef.current = []
    applyStrokes([])
    forceHistoryUpdate((v) => v + 1)
  }, [applyStrokes])

  const setBrush = useCallback((patch: Partial<Brush>) => {
    setBrushState((b) => ({
      ...b,
      ...patch,
      size: patch.size != null ? clampSize(patch.size) : b.size,
      opacity: patch.opacity != null ? Math.max(0.05, Math.min(1, patch.opacity)) : b.opacity,
    }))
  }, [])

  const canUndo = pastRef.current.length > 0
  const canRedo = futureRef.current.length > 0

  /* Keyboard shortcuts are dispatched as window events by the canvas. */
  useEffect(() => {
    const onUndo = () => undo()
    const onRedo = () => redo()
    window.addEventListener('dv:undo', onUndo)
    window.addEventListener('dv:redo', onRedo)
    return () => {
      window.removeEventListener('dv:undo', onUndo)
      window.removeEventListener('dv:redo', onRedo)
    }
  }, [undo, redo])

  /* ---------------- generation ---------------- */

  const estimatedCost = useMemo(() => {
    const model = getModel()
    const area = getArea()
    const perImage = estimateCost({ model, area, n: 1 })
    return perImage * Math.max(1, variations.length || 3)
  }, [variations.length])

  const generate = useCallback(
    async (styleIds: AiStyleId[], countPerStyle = 3): Promise<boolean> => {
      if (generating) return false
      if (strokes.length === 0) {
        setGenerationError({
          title: 'Nothing to transform',
          detail: 'Draw something on the canvas first — the transformation needs a subject.',
          retryable: false,
        })
        return false
      }
      if (!hasApiKey()) {
        // No key at all. On a published site that means the deployment was
        // built without one — the owner's problem, not the visitor's, so the
        // message says so rather than asking the visitor to add a key.
        setGenerationError({
          title: 'This site has no API key',
          detail:
            'The site was published without an image API key, so nothing can be generated. Its owner needs to set VITE_IMAGE_API_KEY in the project’s environment variables and redeploy — or add a key in Settings for this browser only.',
          retryable: false,
          needsKey: true,
        })
        return false
      }

      // Take one unit of the day's allowance before the request goes out.
      // The server counts them, so the browser cannot ask for more than it
      // is given — and a request it cannot pay for never reaches the API.
      const allowance = await consumeUsage()
      if (!allowance) {
        setGenerationError({
          title: 'The daily limit could not be checked',
          detail:
            'This site only generates images for visitors the server has counted, and the counter could not be reached. Try again in a moment.',
          retryable: true,
        })
        return false
      }
      setUsage(allowance)
      if (!allowance.allowed) {
        setGenerationError({
          title: 'Daily limit reached',
          detail: limitMessage(allowance),
          retryable: false,
        })
        return false
      }

      setGenerating(true)
      setGenerationError(null)
      setGenerationPhase('capture')

      const model = getModel()
      const provider: Provider = modelIsLegacy(model) ? 'image01' : 'h3'
      const aspect = closestAspectRatio(EXPORT_WIDTH, EXPORT_HEIGHT)

      // Build the reference image once and reuse it for every request.
      const drawing = renderDrawingCanvas(strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
      setGenerationPhase('reference')
      const reference = buildReferenceImage(drawing, theme, themeOptions, referenceMode)

      const total = styleIds.length
      let completed = 0
      let produced = false
      const collected: Variation[] = []

      try {
        for (const id of styleIds) {
          const style = getStyle(id)
          setGenerationLabel(style.name)
          setGenerationProgress(completed / total)
          setGenerationPhase('transform')

          const prompt = buildTransformPrompt(style, { themeName: theme.name })
          const result = await generateImages({
            prompt,
            referenceImage: reference.dataUrl,
            n: countPerStyle,
            aspectRatio: provider === 'h3' ? aspect : '4:3',
            area: getArea(),
            model,
            provider,
          })

          const items: Variation[] = []
          for (const image of result.images) {
            if (!image.error && (image.b64 || image.url)) produced = true
            items.push({
              id: nextId('var'),
              styleId: id,
              styleName: style.name,
              b64: image.b64,
              url: image.url,
              revisedPrompt: image.revisedPrompt,
              error: image.error,
              createdAt: Date.now(),
            })
          }

          collected.push(...items)
          completed += 1
          setGenerationProgress(completed / total)
          // The updater must stay pure — React Strict Mode invokes it twice.
          setVariations((v) => [...v, ...items])
          if (completed >= total) setGenerationPhase('finish')
        }

        updateProgress((p) => {
          for (const id of styleIds) recordGeneration(p, id)
          syncAchievements(p)
        })
      } catch (err) {
        const described = describe(err)
        setGenerationError(described)
      } finally {
        setGenerating(false)
        setGenerationProgress(0)
        setGenerationLabel('')
      }
      return produced
    },
    [generating, strokes, theme, themeOptions, referenceMode],
  )

  const clearVariations = useCallback(() => setVariations([]), [])

  /* ---------------- gallery ---------------- */

  const saveToGallery = useCallback(
    async (title?: string): Promise<string | null> => {
      if (strokes.length === 0) {
        showToast('Draw something before saving.')
        return null
      }
      try {
        const drawingCanvas = renderDrawingCanvas(strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
        const artworkCanvas = compositeArtwork(theme, themeOptions, strokes, EXPORT_WIDTH, EXPORT_HEIGHT)

        const drawingBlob = await toBlob(drawingCanvas)
        const compositeBlob = await toBlob(artworkCanvas)

        // Only the results that produced an image, in the order they arrived.
        // The newest one is the interpretation the user is looking at, so it
        // is the one the gallery compares against the original.
        const withImages = variations.filter((v) => !v.error && (v.b64 || v.url))
        const artworkBlobs: Blob[] = []
        for (const v of withImages) {
          if (v.b64) artworkBlobs.push(base64Blob(v.b64))
          else if (v.url) artworkBlobs.push(await fetchBlob(v.url))
        }
        const latest = withImages[withImages.length - 1]

        const id = nextId('art')
        const styleName = latest?.styleName ?? getStyle(styleId).name
        await saveArtwork({
          id,
          title: title?.trim() || `${theme.name} · ${styleName}`,
          createdAt: Date.now(),
          themeId,
          themeName: theme.name,
          styleId: latest?.styleId ?? styleId,
          styleName,
          drawingBlob,
          compositeBlob,
          artworkBlobs,
          strokes,
          favoriteIndex: artworkBlobs.length ? artworkBlobs.length - 1 : null,
          fromChallenge: Boolean(activeChallenge),
          challenge: activeChallenge
            ? {
                prompt: activeChallenge.challenge.prompt,
                difficulty: activeChallenge.challenge.difficulty,
                dateKey: activeChallenge.dateKey,
              }
            : undefined,
        })
        updateProgress((p) => {
          recordArtworkSaved(p)
          syncAchievements(p)
        })
        showToast('Saved to your gallery.')
        return id
      } catch (err) {
        showToast('Could not save to the gallery.')
        console.error(err)
        return null
      }
    },
    [strokes, theme, themeOptions, variations, themeId, styleId, activeChallenge, showToast],
  )

  const loadArtwork = useCallback(
    (artwork: {
      themeId: ThemeId
      themeOptions: Record<string, string>
      strokes: Stroke[]
      styleId: AiStyleId
    }) => {
      const next = getTheme(artwork.themeId)
      setThemeIdState(next.id)
      setThemeOptions(
        Object.keys(artwork.themeOptions ?? {}).length
          ? artwork.themeOptions
          : defaultOptions(next),
      )
      applyStrokes(artwork.strokes ?? [])
      pastRef.current = []
      futureRef.current = []
      setStyle(artwork.styleId)
      setVariations([])
      setGenerationError(null)
      forceHistoryUpdate((v) => v + 1)
    },
    [applyStrokes],
  )

  /* ---------------- session persistence ---------------- */

  // Restoring runs once, on mount, and must land before the first save —
  // otherwise an empty session would overwrite what is already stored.
  const restoredRef = useRef(false)

  useEffect(() => {
    let cancelled = false
    void loadSession<StudioSession>()
      .then((session) => {
        if (cancelled || !session) return
        if (session.themeId && getTheme(session.themeId)) {
          const restoredTheme = getTheme(session.themeId)
          setThemeIdState(session.themeId)
          setBrushState((b) => ({ ...b, color: restoredTheme.defaultColor }))
          if (session.themeOptions) setThemeOptions(session.themeOptions)
        }
        if (session.styleId) setStyleId(session.styleId)
        if (Array.isArray(session.strokes) && session.strokes.length > 0) {
          applyStrokes(session.strokes)
        }
        if (Array.isArray(session.variations) && session.variations.length > 0) {
          setVariations(session.variations)
        }
      })
      .catch((err) => console.warn('Could not restore the studio session', err))
      .finally(() => {
        if (cancelled) return
        restoredRef.current = true
        forceHistoryUpdate((v) => v + 1)
      })
    return () => {
      cancelled = true
    }
  }, [applyStrokes])

  useEffect(() => {
    if (!restoredRef.current) return
    const timer = window.setTimeout(() => {
      const session: StudioSession = { themeId, themeOptions, styleId, strokes, variations }
      void saveSession(session).catch((err) => console.warn('Could not save the studio session', err))
    }, SESSION_SAVE_DELAY)
    return () => window.clearTimeout(timer)
  }, [themeId, themeOptions, styleId, strokes, variations])

  /* ---------------- challenge ---------------- */
  const startChallenge = useCallback((challenge: Challenge, key: string) => {
    setActiveChallenge({ challenge, dateKey: key, startedAt: Date.now() })
  }, [])

  const endChallenge = useCallback(
    (timeSpentMs: number) => {
      if (!activeChallenge) return
      updateProgress((p) => {
        completeChallenge(p, activeChallenge.challenge, activeChallenge.dateKey, timeSpentMs, strokesRef.current.length)
        syncAchievements(p)
      })
      setActiveChallenge(null)
    },
    [activeChallenge],
  )

  const reset = useCallback(() => {
    applyStrokes([])
    pastRef.current = []
    futureRef.current = []
    setVariations([])
    setGenerationError(null)
    void clearSession().catch(() => undefined)
    forceHistoryUpdate((v) => v + 1)
  }, [applyStrokes])

  const value: StudioValue = {
    themeId,
    theme,
    themeOptions,
    setTheme,
    setThemeOption,
    strokes,
    brush,
    setBrush,
    commitStroke,
    undo,
    redo,
    clearCanvas,
    canUndo,
    canRedo,
    styleId,
    setStyle,
    referenceMode,
    setReferenceMode,
    variations,
    generating,
    generationLabel,
    generationProgress,
    generationPhase,
    generationError,
    generate,
    clearVariations,
    estimatedCost,
    usage,
    saveToGallery,
    loadArtwork,
    activeChallenge,
    startChallenge,
    endChallenge,
    toast,
    showToast,
    reset,
  }

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>
}

export function useStudio(): StudioValue {
  const ctx = useContext(StudioContext)
  if (!ctx) throw new Error('useStudio must be used inside a StudioProvider')
  return ctx
}

export { AI_STYLES }

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

function describe(err: unknown): { title: string; detail: string; retryable: boolean } {
  const message = err instanceof Error ? err.message : 'Unknown error'
  if (message.includes('Rate limit')) {
    return { title: 'Rate limit reached', detail: 'The service is throttling requests. Wait a moment and retry.', retryable: true }
  }
  if (message.includes('balance') || message.includes('credit')) {
    return { title: 'Insufficient balance', detail: 'Your account needs more credit for this generation.', retryable: false }
  }
  if (message.includes('key')) {
    return { title: 'API key problem', detail: 'Your API key is missing or invalid. Check it in Settings.', retryable: false }
  }
  if (message.includes('content filter') || message.includes('blocked')) {
    return { title: 'Blocked by content filter', detail: 'The service rejected this prompt or image. Try a different subject or style.', retryable: false }
  }
  if (message.includes('reach')) {
    return { title: 'Could not reach the image service', detail: 'The browser could not complete the request. Check your connection and retry.', retryable: true }
  }
  return { title: message, detail: 'The service returned an error. You can retry the generation.', retryable: true }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed'))), 'image/png')
  })
}

function base64Blob(b64: string): Blob {
  const clean = b64.includes(',') ? b64.slice(b64.indexOf(',') + 1) : b64
  const bin = atob(clean)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: 'image/png' })
}

async function fetchBlob(url: string): Promise<Blob> {
  try {
    const res = await fetch(url)
    if (res.ok) return await res.blob()
  } catch {
    /* fall through */
  }
  return new Blob([], { type: 'image/png' })
}
