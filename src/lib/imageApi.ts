/**
 * Image generation client.
 *
 * Runs entirely in the browser. The API host sends
 * `Access-Control-Allow-Origin: *` and allows the `Authorization` header on
 * preflight, so these calls work directly from the browser with no proxy and
 * no backend of any kind.
 *
 * Two code paths are supported:
 *   'h3'      → POST /v1/images/edits       (H3 image model, image reference)
 *   'image01' → POST /v1/image_generation   (image-01, subject_reference)
 *
 * Both accept a Base64 data-URI as the reference image, so the drawing never
 * has to leave the device before being uploaded.
 */

import type { GeneratedImage, GenerationResult } from '../types'

export type Provider = 'h3' | 'image01'

export const DEFAULT_BASE_URL = 'https://api.minimax.io'
export const DEFAULT_MODEL = 'MiniMax-H3-Image'
export const DEFAULT_AREA = '2K'

/** LocalStorage key for a user-supplied key (overrides the env var). */
export const API_KEY_STORAGE_KEY = 'doodlevelse.imageApi.apiKey'

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

interface RawEnv {
  VITE_IMAGE_API_KEY?: string
  VITE_IMAGE_BASE_URL?: string
  VITE_IMAGE_MODEL?: string
  VITE_IMAGE_AREA?: string
  VITE_IMAGE_N?: string
}

function env(): RawEnv {
  try {
    return (import.meta.env ?? {}) as RawEnv
  } catch {
    return {}
  }
}

function localKey(): string {
  try {
    return localStorage.getItem(API_KEY_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

export function getApiKey(): string {
  // A key entered at runtime (Settings) wins over the one baked into the
  // build — otherwise the Settings sheet would appear to do nothing.
  const fromLocal = localKey().trim()
  if (fromLocal) return fromLocal
  return env().VITE_IMAGE_API_KEY?.trim() ?? ''
}

/**
 * Where the key in use comes from.
 *
 *   'build'   — compiled into the bundle from VITE_IMAGE_API_KEY. This is the
 *               normal case for a published site: every visitor gets it and
 *               nobody has to add anything.
 *   'browser' — typed into the Settings sheet and kept in localStorage.
 *   'none'    — the build has no key and the browser has none either, so
 *               nothing can be generated. That is a deployment problem, not
 *               something the visitor can fix.
 */
export type ApiKeyOrigin = 'none' | 'browser' | 'build'

export function apiKeyOrigin(): ApiKeyOrigin {
  if (localKey().trim()) return 'browser'
  if (env().VITE_IMAGE_API_KEY?.trim()) return 'build'
  return 'none'
}

export function setApiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(API_KEY_STORAGE_KEY, key.trim())
    else localStorage.removeItem(API_KEY_STORAGE_KEY)
  } catch {
    /* storage unavailable — the env var path still works */
  }
}

export function hasApiKey(): boolean {
  return getApiKey().length > 0
}

/** True when the build itself carries a key — i.e. visitors need to do nothing. */
export function hasBuiltInKey(): boolean {
  return apiKeyOrigin() === 'build'
}

export function getBaseUrl(): string {
  const base = env().VITE_IMAGE_BASE_URL?.trim()
  return (base || DEFAULT_BASE_URL).replace(/\/+$/, '')
}

export function getModel(): string {
  const m = env().VITE_IMAGE_MODEL?.trim()
  return m || DEFAULT_MODEL
}

export function getArea(): '1K' | '2K' | '4K' {
  const a = env().VITE_IMAGE_AREA?.trim().toUpperCase()
  return a === '1K' || a === '4K' ? a : DEFAULT_AREA
}

export function getDefaultN(): number {
  const n = Number(env().VITE_IMAGE_N)
  if (Number.isFinite(n) && n >= 1 && n <= 10) return Math.floor(n)
  return 3
}

/** True when the configured model is the legacy image-01 line. */
export function modelIsLegacy(model: string = getModel()): boolean {
  return model.toLowerCase().startsWith('image-01')
}

/* ------------------------------------------------------------------ */
/* Errors                                                              */
/* ------------------------------------------------------------------ */

export class ImageApiError extends Error {
  code: string
  status: number
  retryable: boolean
  /** True when the fix is "add your API key". */
  needsKey: boolean

  constructor(opts: { message: string; code?: string; status?: number; retryable?: boolean; needsKey?: boolean }) {
    super(opts.message)
    this.name = 'ImageApiError'
    this.code = opts.code ?? 'unknown'
    this.status = opts.status ?? 0
    this.retryable = opts.retryable ?? false
    this.needsKey = opts.needsKey ?? false
  }
}

/** Human-readable, actionable text for a failed generation. */
export function describeError(err: unknown): { title: string; detail: string; retryable: boolean; needsKey: boolean } {
  if (err instanceof ImageApiError) {
    return { title: err.message, detail: errorDetail(err.code), retryable: err.retryable, needsKey: err.needsKey }
  }
  if (err instanceof DOMException && err.name === 'AbortError') {
    return { title: 'Generation cancelled', detail: 'The request was cancelled before it finished.', retryable: true, needsKey: false }
  }
  if (err instanceof TypeError) {
    return {
      title: 'Could not reach the image service',
      detail: 'The browser blocked or failed the network request. Check your connection and that nothing is blocking the image API host.',
      retryable: true,
      needsKey: false,
    }
  }
  return {
    title: 'Something went wrong',
    detail: err instanceof Error ? err.message : 'An unknown error occurred.',
    retryable: true,
    needsKey: false,
  }
}

function errorDetail(code: string): string {
  switch (code) {
    case '1000':
      return 'The service could not generate the image. This is usually transient — try again.'
    case '1001':
      return 'The generation timed out. The image may still be produced; try again or lower the resolution tier.'
    case '1002':
      return 'You have hit the rate limit. Wait a moment before trying again.'
    case '1004':
    case '2049':
      return 'Your API key was rejected. Check it in Settings and make sure it is still active.'
    case '1008':
      return 'Your account balance is too low for this request. Top up and try again.'
    case '1026':
      return 'The prompt was blocked by the content filter. Try a different subject or style.'
    case '1027':
      return 'The generated image was blocked by the content filter. Try a different subject or style.'
    case '2013':
      return 'The service rejected the request parameters. Try a different canvas theme or aspect ratio.'
    case '2053':
      return 'Your plan does not include enough credit for this request.'
    case '2067':
      return 'Auto-consumption is switched off for your account, so the request was blocked.'
    case '2068':
      return 'Your plan tier does not include the requested model.'
    case 'network':
      return 'The request never reached the image service. Check your connection, then try again.'
    case 'timeout':
      return 'The request took too long and was aborted. Try again, or lower the resolution tier.'
    default:
      return 'The service returned an error. Check the details above and try again.'
  }
}

/** Map a service status code onto a typed error. */
function errorForCode(code: string, status: number, fallbackMessage?: string): ImageApiError {
  const numeric = Number(code)
  const retryable = numeric === 1000 || numeric === 1001 || numeric === 1002
  const needsKey = numeric === 1004 || numeric === 2049
  const titles: Record<string, string> = {
    '1000': 'Generation failed',
    '1001': 'Generation timed out',
    '1002': 'Rate limit reached',
    '1004': 'Authentication failed',
    '1008': 'Insufficient balance',
    '1026': 'Prompt blocked by content filter',
    '1027': 'Image blocked by content filter',
    '2013': 'Invalid request parameters',
    '2049': 'Invalid API key',
    '2053': 'Insufficient credit',
    '2067': 'Auto-consumption is disabled',
    '2068': 'Model not available on your plan',
  }
  return new ImageApiError({
    message: titles[code] ?? fallbackMessage ?? 'Image request failed',
    code,
    status,
    retryable,
    needsKey,
  })
}

/* ------------------------------------------------------------------ */
/* Request                                                             */
/* ------------------------------------------------------------------ */

export interface GenerateRequest {
  prompt: string
  /** Base64 data-URI of the drawing to transform. */
  referenceImage: string
  /** How many interpretations to return (1–10). */
  n: number
  /** Aspect ratio string, e.g. "4:3". */
  aspectRatio?: string
  /** Resolution tier for the H3 models. */
  area?: '1K' | '2K' | '4K'
  /** Override the model. */
  model?: string
  /** Override the code path. */
  provider?: Provider
  signal?: AbortSignal
}

const REQUEST_TIMEOUT_MS = 300_000

/**
 * Send one generation request to the image API and normalise the response.
 *
 * A single request with `n: 3` produces three interpretations — DoodleVerse
 * never issues duplicate calls to fake variations.
 */
export async function generateImages(req: GenerateRequest): Promise<GenerationResult> {
  const key = getApiKey()
  if (!key) {
    throw new ImageApiError({
      message: 'No API key',
      code: '1004',
      status: 401,
      needsKey: true,
    })
  }

  const model = req.model ?? getModel()
  const provider: Provider = req.provider ?? (modelIsLegacy(model) ? 'image01' : 'h3')
  const n = Math.max(1, Math.min(10, Math.floor(req.n)))

  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS)
  const onAbort = () => controller.abort()
  req.signal?.addEventListener('abort', onAbort)

  const url = provider === 'h3' ? `${getBaseUrl()}/v1/images/edits` : `${getBaseUrl()}/v1/image_generation`

  const body =
    provider === 'h3'
      ? {
          model,
          prompt: req.prompt,
          images: [{ image_url: req.referenceImage }],
          n,
          aspect_ratio: req.aspectRatio ?? 'auto',
          area: req.area ?? getArea(),
          output_format: 'png',
          response_format: 'b64_json',
          stream: false,
        }
      : {
          model,
          prompt: req.prompt,
          subject_reference: [{ type: 'character', image_file: req.referenceImage }],
          n,
          aspect_ratio: req.aspectRatio ?? '1:1',
          response_format: 'base64',
          prompt_optimizer: false,
        }

  let raw: unknown
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    })

    const text = await res.text()
    let parsed: unknown = null
    try {
      parsed = text ? JSON.parse(text) : null
    } catch {
      parsed = null
    }

    if (!res.ok) {
      const apiError = extractApiError(parsed)
      throw errorForCode(apiError.code ?? String(res.status), res.status, apiError.message ?? `HTTP ${res.status}`)
    }

    raw = parsed
  } catch (err) {
    if (err instanceof ImageApiError) throw err
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (req.signal?.aborted) {
        throw new ImageApiError({ message: 'Generation cancelled', code: 'cancelled', retryable: true })
      }
      throw new ImageApiError({ message: 'Request timed out', code: 'timeout', retryable: true })
    }
    throw new ImageApiError({
      message: 'Could not reach the image service',
      code: 'network',
      retryable: true,
    })
  } finally {
    window.clearTimeout(timeout)
    req.signal?.removeEventListener('abort', onAbort)
  }

  return normalise(provider, raw, req.prompt)
}

/** Pull a `{ code, message }` pair out of either error response shape. */
function extractApiError(parsed: unknown): { code?: string; message?: string } {
  if (!parsed || typeof parsed !== 'object') return {}
  const p = parsed as Record<string, unknown>
  const err = p.error as Record<string, unknown> | undefined
  if (err) {
    return {
      code: err.code != null ? String(err.code) : undefined,
      message: typeof err.message === 'string' ? err.message : undefined,
    }
  }
  const base = p.base_resp as Record<string, unknown> | undefined
  if (base) {
    return {
      code: base.status_code != null ? String(base.status_code) : undefined,
      message: typeof base.status_msg === 'string' ? base.status_msg : undefined,
    }
  }
  return {}
}

/** Normalise the two response shapes into one `GeneratedImage[]`. */
function normalise(provider: Provider, raw: unknown, prompt: string): GenerationResult {
  const images: GeneratedImage[] = []

  if (provider === 'h3') {
    const p = (raw ?? {}) as Record<string, unknown>
    const data = Array.isArray(p.data) ? (p.data as Record<string, unknown>[]) : []
    for (const item of data) {
      const err = item.error as { code?: string; message?: string } | undefined
      if (err) {
        images.push({ error: { code: String(err.code ?? '1000'), message: err.message ?? 'Generation failed' } })
        continue
      }
      images.push({
        b64: typeof item.b64_json === 'string' ? item.b64_json : undefined,
        url: typeof item.url === 'string' ? item.url : undefined,
        revisedPrompt: typeof item.revised_prompt === 'string' ? item.revised_prompt : undefined,
        size: typeof item.size === 'string' ? item.size : undefined,
      })
    }
    const usage = p.usage as Record<string, unknown> | undefined
    return {
      images,
      provider,
      prompt,
      requestId: typeof p.request_id === 'string' ? p.request_id : undefined,
      usage: usage
        ? {
            generatedImages: typeof usage.generated_images === 'number' ? usage.generated_images : undefined,
            totalTokens: typeof usage.total_tokens === 'number' ? usage.total_tokens : undefined,
          }
        : undefined,
    }
  }

  // image-01 shape
  const p = (raw ?? {}) as Record<string, unknown>
  const base = p.base_resp as Record<string, unknown> | undefined
  const statusCode = base?.status_code != null ? String(base.status_code) : '0'
  if (statusCode !== '0') {
    throw errorForCode(statusCode, 0, typeof base?.status_msg === 'string' ? base.status_msg : undefined)
  }
  const data = (p.data ?? {}) as Record<string, unknown>
  const b64s = Array.isArray(data.image_base64) ? (data.image_base64 as string[]) : []
  const urls = Array.isArray(data.image_urls) ? (data.image_urls as string[]) : []
  const count = Math.max(b64s.length, urls.length)
  for (let i = 0; i < count; i++) {
    images.push({ b64: b64s[i], url: urls[i] })
  }
  const meta = p.metadata as Record<string, unknown> | undefined
  return {
    images,
    provider,
    prompt,
    requestId: typeof p.id === 'string' ? p.id : undefined,
    usage: meta
      ? {
          generatedImages: typeof meta.success_count === 'number' ? meta.success_count : undefined,
          totalTokens: undefined,
        }
      : undefined,
  }
}

/* ------------------------------------------------------------------ */
/* Cost estimation                                                     */
/* ------------------------------------------------------------------ */

/**
 * Published list prices (USD per image) from the image service's pricing
 * overview. These are list prices — an organisation's own discount is applied
 * on top.
 */
const EDIT_PRICES: Record<string, Record<'1K' | '2K' | '4K', number>> = {
  'MiniMax-H3-Image': { '1K': 0.02654, '2K': 0.02658, '4K': 0.03656 },
  'MiniMax-H3-Image-Highspeed': { '1K': 0.04525, '2K': 0.04576, '4K': 0.06837 },
}

export const LEGACY_IMAGE_PRICE = 0.0035

/** Estimated cost in USD for `n` images. */
export function estimateCost(opts: { model?: string; area?: '1K' | '2K' | '4K'; n: number }): number {
  const model = opts.model ?? getModel()
  const area = opts.area ?? getArea()
  const n = Math.max(1, opts.n)
  if (modelIsLegacy(model)) return LEGACY_IMAGE_PRICE * n
  const table = EDIT_PRICES[model] ?? EDIT_PRICES['MiniMax-H3-Image']
  return table[area] * n
}

/** Human-readable model label for the settings panel. */
export function modelLabel(model = getModel()): string {
  switch (model) {
    case 'MiniMax-H3-Image':
      return 'Standard'
    case 'MiniMax-H3-Image-Highspeed':
      return 'Highspeed'
    default:
      return model
  }
}

/* ------------------------------------------------------------------ */
/* Data helpers                                                        */
/* ------------------------------------------------------------------ */

/** Decode a Base64 payload (no data-URI prefix) into a Blob. */
export function base64ToBlob(b64: string, mime = 'image/png'): Blob {
  const clean = b64.includes(',') ? b64.slice(b64.indexOf(',') + 1) : b64
  const bin = atob(clean)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return new Blob([bytes], { type: mime })
}

/** Build a Blob URL for a Base64 payload. */
export function base64ToUrl(b64: string, mime = 'image/png'): string {
  return URL.createObjectURL(base64ToBlob(b64, mime))
}

/** Trigger a browser download for a Blob. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  // Give the browser a moment to start the download before revoking.
  setTimeout(() => URL.revokeObjectURL(url), 4000)
}

/** Trigger a browser download for a remote URL (cross-origin safe). */
export async function downloadUrl(url: string, filename: string): Promise<void> {
  try {
    const res = await fetch(url)
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const blob = await res.blob()
    downloadBlob(blob, filename)
  } catch {
    // Fall back to a plain link if the CDN blocks the fetch.
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.target = '_blank'
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
  }
}
