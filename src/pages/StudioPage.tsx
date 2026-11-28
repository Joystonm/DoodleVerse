import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertCircle,
  Check,
  ChevronDown,
  Clock,
  Download,
  Images,
  KeyRound,
  Palette,
  RefreshCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { DrawingCanvas } from '../components/DrawingCanvas'
import { Toolbar } from '../components/Toolbar'
import { BrushPanel } from '../components/BrushPanel'
import { StyleGallery, StyleRoulette } from '../components/StyleGallery'
import { TransformOverlay } from '../components/TransformOverlay'
import { ThemePreview } from '../components/ThemePreview'
import { Button, Card, Modal, SectionLabel } from '../components/ui'
import { CANVAS_THEMES } from '../data/canvasThemes'
import { getStyle } from '../data/aiStyles'
import { useStudio, EXPORT_WIDTH, EXPORT_HEIGHT } from '../state/StudioContext'
import { compositeArtwork, downloadCanvas, renderDrawingCanvas } from '../lib/exporter'
import { estimateCost, getArea, getModel, hasApiKey } from '../lib/imageApi'
import { limitMessage } from '../lib/usageLimit'

/** What part of the drawing the image API receives as the image reference. */
const REFERENCE_OPTIONS = [
  {
    value: 'subject',
    label: 'Subject only',
    hint: 'Cropped to your drawing on a clean ground',
  },
  {
    value: 'canvas',
    label: 'Full canvas',
    hint: 'Exactly what you see, surface included',
  },
] as const

export default function StudioPage() {
  const navigate = useNavigate()
  const {
    theme,
    themeId,
    themeOptions,
    setTheme,
    setThemeOption,
    strokes,
    brush,
    setStyle,
    styleId,
    referenceMode,
    setReferenceMode,
    variations,
    generating,
    generationProgress,
    generationLabel,
    generationPhase,
    generationError,
    generate,
    saveToGallery,
    activeChallenge,
    usage,
  } = useStudio()

  const [themeOpen, setThemeOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [elapsed, setElapsed] = useState(0)

  /* challenge timer */
  useEffect(() => {
    if (!activeChallenge) return
    const tick = () => setElapsed(Date.now() - activeChallenge.startedAt)
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [activeChallenge])

  const style = getStyle(styleId)

  const previewUrl = useMemo(() => {
    // A lightweight preview of the current drawing for the transform overlay.
    const canvas = renderDrawingCanvas(strokes, 320, 240)
    return canvas.toDataURL('image/png')
  }, [strokes])

  const downloadDrawing = () => {
    const canvas = compositeArtwork(theme, themeOptions, strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
    downloadCanvas(canvas, `doodlevelse-${themeId}-${Date.now()}.png`)
  }

  const doTransform = async () => {
    const ok = await generate([styleId], 3)
    // Only leave the studio when something was actually produced — otherwise
    // stay put so the error banner is right next to the button.
    if (ok) navigate('/result')
  }

  return (
    <div className="mx-auto flex min-h-full w-full max-w-[1600px] flex-col px-3 py-3 sm:px-5 sm:py-4 lg:h-full lg:min-h-0">
      {/* ── Studio bar ──────────────────────────────────────── */}
      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
        <div className="relative">
          <button
            type="button"
            onClick={() => setThemeOpen((o) => !o)}
            className="inline-flex h-10 items-center gap-2.5 rounded-xl border border-canvas-200 bg-white py-1.5 pl-1.5 pr-3 transition-colors hover:border-canvas-300"
          >
            <span className="block h-7 w-9 shrink-0 overflow-hidden rounded-lg border border-canvas-200">
              <ThemePreview theme={theme} width={72} height={56} />
            </span>
            <span className="text-left">
              <span className="block text-[13px] font-semibold leading-tight text-canvas-900">{theme.name}</span>
              <span className="hidden text-[10px] leading-tight text-canvas-500 sm:block">{theme.tagline}</span>
            </span>
            <ChevronDown size={15} className="ml-1 shrink-0 text-canvas-400" />
          </button>

          <AnimatePresence>
            {themeOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setThemeOpen(false)} />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.98 }}
                  transition={{ duration: 0.16 }}
                  className="absolute left-0 top-full z-40 mt-2 w-[400px] rounded-2xl border border-canvas-200 bg-white p-3 shadow-float"
                >
                  <p className="mb-2 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-canvas-500">
                    Switch canvas — your drawing stays
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    {CANVAS_THEMES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setTheme(t.id)
                          setThemeOpen(false)
                        }}
                        className={`flex items-center gap-2 rounded-lg border p-1.5 text-left transition-colors ${
                          t.id === themeId
                            ? 'border-canvas-900 bg-canvas-50'
                            : 'border-canvas-200 hover:border-canvas-300 hover:bg-canvas-50'
                        }`}
                      >
                        <span className="block h-8 w-10 shrink-0 overflow-hidden rounded border border-canvas-200">
                          <ThemePreview theme={t} width={80} height={64} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-[11px] font-medium text-canvas-800">
                          {t.name}
                        </span>
                        {t.id === themeId && <Check size={12} className="shrink-0 text-canvas-900" />}
                      </button>
                    ))}
                  </div>

                  {theme.options.length > 0 && (
                    <div className="mt-3 space-y-3 border-t border-canvas-200 pt-3">
                      {theme.options.map((opt) => (
                        <div key={opt.id}>
                          <p className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-canvas-500">
                            {opt.label}
                          </p>
                          <div className="flex gap-1.5 px-1">
                            {opt.values.map((v) => (
                              <button
                                key={v.value}
                                type="button"
                                onClick={() => setThemeOption(opt.id, v.value)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-medium transition-colors ${
                                  themeOptions[opt.id] === v.value
                                    ? 'bg-canvas-900 text-canvas-50'
                                    : 'bg-canvas-100 text-canvas-600 hover:bg-canvas-200'
                                }`}
                              >
                                {v.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {activeChallenge && (
          <div className="inline-flex h-10 items-center gap-2 rounded-xl border border-ember-200 bg-ember-50 px-3">
            <Clock size={13} className="shrink-0 text-ember-600" />
            <span className="max-w-[180px] truncate text-[12px] font-medium text-ember-800">
              {activeChallenge.challenge.prompt}
            </span>
            <span className="tabular text-[12px] font-semibold text-ember-700">
              {Math.floor(elapsed / 60000)}:{String(Math.floor((elapsed % 60000) / 1000)).padStart(2, '0')}
            </span>
          </div>
        )}

        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            className="lg:hidden"
            onClick={() => setSettingsOpen(true)}
          >
            <SlidersHorizontal size={14} />
            <span className="hidden sm:inline">Brush</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={downloadDrawing} disabled={strokes.length === 0}>
            <Download size={14} />
            <span className="hidden sm:inline">Export</span>
          </Button>
          <Button variant="secondary" size="sm" onClick={() => saveToGallery()} disabled={strokes.length === 0}>
            <Save size={14} />
            <span className="hidden sm:inline">Save</span>
          </Button>
        </div>
      </div>

      {/* ── Error banner ────────────────────────────────────── */}
      <AnimatePresence>
        {generationError && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-3 shrink-0 overflow-hidden"
          >
            <div className="flex flex-wrap items-start gap-3 rounded-xl border border-ember-200 bg-ember-50 px-4 py-3">
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-ember-600" />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-semibold text-ember-900">{generationError.title}</p>
                <p className="mt-0.5 text-[12px] leading-relaxed text-ember-700">{generationError.detail}</p>
              </div>
              <div className="flex gap-2">
                {generationError.needsKey ? (
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => window.dispatchEvent(new CustomEvent('dv:settings'))}
                  >
                    <KeyRound size={13} />
                    Add API key
                  </Button>
                ) : (
                  generationError.retryable && (
                    <Button size="sm" variant="secondary" onClick={() => void doTransform()}>
                      <RefreshCw size={13} />
                      Retry
                    </Button>
                  )
                )}
                <Button size="sm" variant="ghost" onClick={() => navigate('/result')}>
                  Open results
                </Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Workspace ────────────────────────────────────────── */}
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[236px_minmax(0,1fr)_304px] lg:grid-rows-[minmax(0,1fr)] lg:gap-4">
        {/* Left: tools + brush (desktop only — mobile gets the strip below
            the canvas, so this column is empty on small screens. */}
        <aside className="order-2 hidden space-y-3 lg:order-1 lg:block lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 scrollbar-slim">
          <Card className="p-3.5">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <SectionLabel>Tools</SectionLabel>
              <span className="text-[11px] font-medium text-canvas-500">{brush.tool}</span>
            </div>
            <Toolbar />
          </Card>

          <Card className="p-4">
            <BrushPanel />
          </Card>
        </aside>

        {/* Centre: canvas */}
        <section className="order-1 flex min-h-0 flex-col gap-3 lg:order-2">
          <Card className="flex min-h-0 flex-1 flex-col overflow-hidden p-3 sm:p-4">
            <div className="flex min-h-0 flex-1 items-center justify-center">
              <DrawingCanvas className="max-h-full w-full" />
            </div>

            {/* Canvas footer — the reference mode belongs next to the canvas
                it describes, and stays reachable at every breakpoint. */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-t border-canvas-200 px-1 pt-2.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-canvas-400">
                  AI sees
                </span>
                <div className="flex rounded-lg bg-canvas-100 p-0.5">
                  {REFERENCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setReferenceMode(opt.value)}
                      title={opt.hint}
                      aria-pressed={referenceMode === opt.value}
                      className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                        referenceMode === opt.value
                          ? 'bg-white text-canvas-900 shadow-[0_1px_2px_rgba(30,26,21,0.08)]'
                          : 'text-canvas-500 hover:text-canvas-800'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <span className="tabular text-[11px] text-canvas-400">
                {strokes.length} stroke{strokes.length === 1 ? '' : 's'} · {brush.tool} ·{' '}
                {Math.round(brush.size)}px · {Math.round(brush.opacity * 100)}%
              </span>
            </div>
          </Card>

          {/* Mobile: tools strip + colour swatches */}
          <Card className="p-3.5 lg:hidden">
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <SectionLabel>Tools</SectionLabel>
              <span className="text-[11px] font-medium text-canvas-500">{brush.tool}</span>
            </div>
            <Toolbar variant="strip" />
          </Card>

          <Card className="p-4 lg:hidden">
            <BrushPanel section="colour" />
          </Card>
        </section>

        {/* Right: AI */}
        <aside className="order-3 space-y-3 lg:min-h-0 lg:overflow-y-auto lg:pr-0.5 scrollbar-slim">
          <Card className="p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <SectionLabel>Step 2 · Pick a style</SectionLabel>
                <p className="mt-1 truncate text-[13px] text-canvas-600">
                  <span className="font-medium text-canvas-900">{style.name}</span> — {style.short}
                </p>
              </div>
              <Palette size={16} className="mt-0.5 shrink-0 text-canvas-300" />
            </div>

            <div className="mt-3 max-h-[168px] overflow-y-auto pr-1 scrollbar-slim">
              <StyleGallery compact />
            </div>

            <div className="mt-4 border-t border-canvas-200 pt-4">
              <StyleRoulette onRoll={(ids) => setStyle(ids[0])} />
            </div>
          </Card>

          <div className="rounded-2xl border border-magic-200 bg-gradient-to-br from-magic-50 via-white to-white p-4 shadow-[0_1px_2px_rgba(30,26,21,0.04)]">
            <div className="flex items-center gap-2">
              <WandSparkles size={15} className="text-magic-600" />
              <SectionLabel className="text-magic-600">Step 3 · Transform</SectionLabel>
            </div>

            <p className="mt-2 text-[13px] leading-relaxed text-canvas-600">
              The image API receives your actual drawing as an image reference and re-renders it in{' '}
              <span className="font-medium text-canvas-900">{style.name}</span>, preserving the subject.
            </p>

            {!hasApiKey() && (
              <div className="mt-3 rounded-lg border border-ember-200 bg-ember-50 px-3 py-2 text-[11px] leading-relaxed text-ember-800">
                No image API key in this build, so nothing can be transformed. Its owner needs to set{' '}
                <span className="font-mono">VITE_IMAGE_API_KEY</span> and redeploy — or add one in Settings
                for this browser only.
              </div>
            )}

            {usage && !usage.allowed && (
              <div className="mt-3 rounded-lg border border-ember-200 bg-ember-50 px-3 py-2 text-[11px] leading-relaxed text-ember-800">
                {limitMessage(usage)}
              </div>
            )}

            <Button
              variant="magic"
              size="lg"
              className="mt-4 w-full"
              disabled={generating || (usage !== null && !usage.allowed)}
              onClick={() => void doTransform()}
            >
              <Sparkles size={17} />
              {generating ? 'Transforming…' : 'Magic Transform'}
            </Button>

            <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-canvas-500">
              <span>
                {strokes.length === 0
                  ? 'Draw something first'
                  : `3 interpretations · ~$${estimateCost({ model: getModel(), area: getArea(), n: 3 }).toFixed(3)}`}
                {usage ? ` · ${usage.remaining} of ${usage.limit} left today` : ''}
              </span>
              {variations.length > 0 && (
                <button
                  type="button"
                  onClick={() => navigate('/result')}
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-magic-700 hover:underline"
                >
                  <Images size={11} />
                  {variations.length} result{variations.length === 1 ? '' : 's'}
                </button>
              )}
            </div>
          </div>

          {/* Reference mode now lives in the canvas footer. */}
        </aside>
      </div>

      <TransformOverlay
        open={generating}
        progress={generationProgress}
        label={generationLabel}
        phase={generationPhase}
        previewUrl={previewUrl}
      />

      {/* Mobile brush settings sheet — size and opacity live here so the
          canvas keeps the screen. */}
      <Modal open={settingsOpen} onClose={() => setSettingsOpen(false)} title="Brush settings">
        <BrushPanel section="size" />
      </Modal>
    </div>
  )
}
