/**
 * Compositing and export.
 *
 * The drawing lives on its own transparent layer; the theme is rendered
 * separately. That separation is what lets us export the artwork with its
 * surface, export a transparent PNG, and — most importantly — send just the
 * subject to the image API without the theme getting in the way.
 */

import type { CanvasTheme, Stroke } from '../types'
import { renderStrokes } from './brushes'
import { makeCanvas } from './textures'

export const MAX_REFERENCE_EDGE = 1536

/** Render the theme texture onto its own canvas. */
export function renderBackgroundCanvas(
  theme: CanvasTheme,
  w: number,
  h: number,
  options: Record<string, string>,
  seed = 1337,
): HTMLCanvasElement {
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  theme.render(ctx, w, h, { options, seed })
  return canvas
}

/** Render the drawing onto a transparent canvas. */
export function renderDrawingCanvas(strokes: Stroke[], w: number, h: number): HTMLCanvasElement {
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  renderStrokes(ctx, strokes, w, h)
  return canvas
}

/** Theme + drawing, combined — the finished artwork. */
export function compositeArtwork(
  theme: CanvasTheme,
  options: Record<string, string>,
  strokes: Stroke[],
  w: number,
  h: number,
): HTMLCanvasElement {
  const canvas = makeCanvas(w, h)
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas
  theme.render(ctx, w, h, { options, seed: 1337 })
  renderStrokes(ctx, strokes, w, h)
  return canvas
}

export type ReferenceMode = 'subject' | 'canvas'

export interface ReferenceResult {
  dataUrl: string
  width: number
  height: number
  mode: ReferenceMode
}

/**
 * Build the image that is sent to the image API.
 *
 * 'subject' crops to the inked region and lays it on a clean white ground,
 * which is what image-reference conditioning expects. 'canvas' sends the
 * finished artwork exactly as the player sees it.
 */
export function buildReferenceImage(
  drawing: HTMLCanvasElement,
  theme: CanvasTheme,
  options: Record<string, string>,
  mode: ReferenceMode = 'subject',
): ReferenceResult {
  const w = drawing.width
  const h = drawing.height

  if (mode === 'canvas') {
    const bg = renderBackgroundCanvas(theme, w, h, options)
    const ctx = bg.getContext('2d')
    if (ctx) {
      ctx.drawImage(drawing, 0, 0)
      const scaled = downscale(bg, MAX_REFERENCE_EDGE)
      return { dataUrl: scaled.toDataURL('image/png'), width: scaled.width, height: scaled.height, mode }
    }
  }

  // Subject mode: find the inked bounds, crop with padding, flatten on white.
  const bounds = findInkBounds(drawing)
  const source = bounds ?? { x: 0, y: 0, w, h }
  const pad = Math.round(Math.max(source.w, source.h) * 0.12)
  const sx = Math.max(0, source.x - pad)
  const sy = Math.max(0, source.y - pad)
  const sw = Math.min(w - sx, source.w + pad * 2)
  const sh = Math.min(h - sy, source.h + pad * 2)

  const out = makeCanvas(sw, sh)
  const octx = out.getContext('2d')
  if (!octx) return { dataUrl: drawing.toDataURL('image/png'), width: w, height: h, mode }
  octx.fillStyle = '#ffffff'
  octx.fillRect(0, 0, sw, sh)
  octx.drawImage(drawing, sx, sy, sw, sh, 0, 0, sw, sh)

  const scaled = downscale(out, MAX_REFERENCE_EDGE)
  return { dataUrl: scaled.toDataURL('image/png'), width: scaled.width, height: scaled.height, mode }
}

/** Scan a canvas for non-transparent pixels. */
export function findInkBounds(canvas: HTMLCanvasElement): { x: number; y: number; w: number; h: number } | null {
  const w = canvas.width
  const h = canvas.height
  if (!w || !h) return null
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const { data } = ctx.getImageData(0, 0, w, h)
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    const row = y * w
    for (let x = 0; x < w; x++) {
      if (data[(row + x) * 4 + 3] > 8) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return null
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 }
}

/** Scale a canvas down so its longest edge is at most `maxEdge`. */
export function downscale(canvas: HTMLCanvasElement, maxEdge: number): HTMLCanvasElement {
  const w = canvas.width
  const h = canvas.height
  const longest = Math.max(w, h)
  if (longest <= maxEdge) return canvas
  const ratio = maxEdge / longest
  const out = makeCanvas(Math.round(w * ratio), Math.round(h * ratio))
  const ctx = out.getContext('2d')
  if (!ctx) return canvas
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, out.width, out.height)
  return out
}

/** Promise-based PNG export. */
export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob)
      else reject(new Error('Could not export the canvas as PNG'))
    }, 'image/png')
  })
}

/** Download any canvas as a PNG. */
export function downloadCanvas(canvas: HTMLCanvasElement, filename: string): void {
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }, 'image/png')
}

/** Safe filename fragment from a title. */
export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'doodleverse'
  )
}
