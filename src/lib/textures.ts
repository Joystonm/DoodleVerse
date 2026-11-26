/**
 * Canvas texture primitives.
 *
 * Every canvas environment in DoodleVerse is generated procedurally with the
 * Canvas 2D API — no image assets to download, and the texture is regenerated
 * at whatever resolution the current surface needs.
 */

import { mulberry32, rand, randInt } from './rng'

/** Create an offscreen 2D canvas. */
export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  return c
}

/**
 * Film-grain / paper-tooth overlay.
 *
 * The noise is generated at a reduced resolution and upscaled, which keeps the
 * cost low enough to regenerate on every resize without a visible seam.
 */
export function grain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { scale?: number; alpha?: number; seed?: number; contrast?: number; mode?: 'overlay' | 'multiply' | 'soft-light' } = {},
): void {
  const { scale = 2, alpha = 0.12, seed = 7, contrast = 1, mode = 'overlay' } = opts
  const nw = Math.max(2, Math.round(w / scale))
  const nh = Math.max(2, Math.round(h / scale))
  const c = makeCanvas(nw, nh)
  const nctx = c.getContext('2d')!
  const img = nctx.createImageData(nw, nh)
  const rng = mulberry32(seed)
  const d = img.data
  for (let i = 0; i < nw * nh; i++) {
    const v = 128 + (rng() - 0.5) * 255 * contrast
    const o = i * 4
    d[o] = v
    d[o + 1] = v
    d[o + 2] = v
    d[o + 3] = 255
  }
  nctx.putImageData(img, 0, 0)
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.globalCompositeOperation = mode
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(c, 0, 0, w, h)
  ctx.restore()
}

/** Soft radial colour wash — the workhorse for stains, glows and watercolour. */
export function wash(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string,
  alpha: number,
  composite: GlobalCompositeOperation = 'source-over',
): void {
  if (radius <= 0 || alpha <= 0) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
  g.addColorStop(0, withAlpha(color, alpha))
  g.addColorStop(0.55, withAlpha(color, alpha * 0.55))
  g.addColorStop(1, withAlpha(color, 0))
  ctx.save()
  ctx.globalCompositeOperation = composite
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

/** Multi-stop linear gradient helper. */
export function linearGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1)
  for (const [offset, color] of stops) g.addColorStop(offset, color)
  return g
}

/** Darkened edges — the "aged paper" / "spotlight" vignette. */
export function vignette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: { color?: string; strength?: number; inner?: number; outer?: number } = {},
): void {
  const { color = '#000000', strength = 0.25, inner = 0.45, outer = 0.95 } = opts
  const cx = w / 2
  const cy = h / 2
  const r = Math.sqrt(cx * cx + cy * cy)
  const g = ctx.createRadialGradient(cx, cy, r * inner, cx, cy, r * outer)
  g.addColorStop(0, withAlpha(color, 0))
  g.addColorStop(1, withAlpha(color, strength))
  ctx.save()
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
  ctx.restore()
}

/** Irregular aged border — mottled staining concentrated near the edges. */
export function agedEdges(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  color = '#7a5a2e',
  count = 26,
  strength = 0.06,
): void {
  const rng = mulberry32(seed)
  const minDim = Math.min(w, h)
  for (let i = 0; i < count; i++) {
    const edge = randInt(rng, 0, 3)
    let x = 0
    let y = 0
    if (edge === 0) {
      x = rand(rng, 0, w)
      y = rand(rng, 0, minDim * 0.12)
    } else if (edge === 1) {
      x = rand(rng, 0, w)
      y = rand(rng, h - minDim * 0.12, h)
    } else if (edge === 2) {
      x = rand(rng, 0, minDim * 0.12)
      y = rand(rng, 0, h)
    } else {
      x = rand(rng, w - minDim * 0.12, w)
      y = rand(rng, 0, h)
    }
    wash(ctx, x, y, rand(rng, minDim * 0.08, minDim * 0.3), color, rand(rng, strength * 0.4, strength), 'multiply')
  }
}

/** Short hairlines — paper fibres, scratches, chalk residue. */
export function fibers(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  opts: { count?: number; color?: string; alpha?: number; len?: number; width?: number } = {},
): void {
  const { count = 220, color = '#8b7355', alpha = 0.06, len = 40, width = 1 } = opts
  const rng = mulberry32(seed)
  ctx.save()
  ctx.strokeStyle = withAlpha(color, alpha)
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  for (let i = 0; i < count; i++) {
    const x = rand(rng, 0, w)
    const y = rand(rng, 0, h)
    const a = rand(rng, 0, Math.PI * 2)
    const l = rand(rng, len * 0.3, len)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
    ctx.stroke()
  }
  ctx.restore()
}

/**
 * Ben-Day halftone dot field — the comic-book signature.
 * Dots are laid on a rotated lattice so the field never looks like a grid.
 */
export function halftone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { spacing?: number; radius?: number; color?: string; alpha?: number; seed?: number; angle?: number } = {},
): void {
  const { spacing = 9, radius = 2.1, color = '#1b1b1b', alpha = 0.16, seed = 3, angle = Math.PI / 6 } = opts
  const rng = mulberry32(seed)
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = withAlpha(color, alpha)
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const diag = Math.hypot(w, h)
  const steps = Math.ceil(diag / spacing) + 2
  for (let i = -steps; i < steps; i++) {
    for (let j = -steps; j < steps; j++) {
      const px = x + w / 2 + (i * spacing) * cos - (j * spacing) * sin
      const py = y + h / 2 + (i * spacing) * sin + (j * spacing) * cos
      const jitter = rand(rng, 0.78, 1.12)
      ctx.beginPath()
      ctx.arc(px, py, radius * jitter, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.restore()
}

/**
 * Fake newsprint columns — rows of short dashes that read as justified text
 * at a glance without needing a font or an actual page of copy.
 */
export function newsprintColumns(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  opts: { columns?: number; top?: number; color?: string; alpha?: number } = {},
): void {
  const { columns = 4, top = 0.1, color = '#2c2a24', alpha = 0.5 } = opts
  const rng = mulberry32(seed)
  const margin = w * 0.06
  const gutter = w * 0.025
  const colWidth = (w - margin * 2 - gutter * (columns - 1)) / columns
  const lineHeight = Math.max(3, h * 0.013)
  ctx.save()
  ctx.fillStyle = withAlpha(color, alpha)
  for (let c = 0; c < columns; c++) {
    const x0 = margin + c * (colWidth + gutter)
    // A fat headline bar on the first column.
    if (c === 0) {
      ctx.globalAlpha = alpha * 0.85
      ctx.fillRect(x0, h * top, colWidth * 0.92, lineHeight * 1.7)
      ctx.globalAlpha = alpha
    }
    let y = h * top + lineHeight * 3.2
    while (y < h * 0.93) {
      // Simulate justified lines: mostly full width with the odd short line.
      const full = rng() > 0.12
      const lineWidth = full ? colWidth : colWidth * rand(rng, 0.35, 0.92)
      let x = x0
      const end = x0 + lineWidth
      while (x < end) {
        const wordW = rand(rng, lineHeight * 0.9, lineHeight * 3.4)
        if (x + wordW > end) break
        ctx.fillRect(x, y, wordW, Math.max(1, lineHeight * 0.42))
        x += wordW + rand(rng, lineHeight * 0.5, lineHeight * 1.4)
      }
      y += lineHeight
    }
  }
  ctx.restore()
}

/**
 * Convert a hex / rgb colour into an rgba() string with the given alpha.
 * Accepts #rgb, #rrggbb, rgb()/rgba() and named colours.
 */
export function withAlpha(color: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha))
  const rgb = parseColor(color)
  if (!rgb) return color
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${a})`
}

/** Parse a CSS colour into { r, g, b }. Returns null for unsupported syntax. */
export function parseColor(color: string): { r: number; g: number; b: number } | null {
  const c = color.trim().toLowerCase()
  if (c.startsWith('#')) {
    const hex = c.slice(1)
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16)
      const g = parseInt(hex[1] + hex[1], 16)
      const b = parseInt(hex[2] + hex[2], 16)
      return { r, g, b }
    }
    if (hex.length === 6) {
      return {
        r: parseInt(hex.slice(0, 2), 16),
        g: parseInt(hex.slice(2, 4), 16),
        b: parseInt(hex.slice(4, 6), 16),
      }
    }
    return null
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/)
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p.trim()))
    if (parts.length >= 3) return { r: parts[0], g: parts[1], b: parts[2] }
  }
  return null
}

/** Mix two hex colours; t=0 → a, t=1 → b. */
export function mixColors(a: string, b: string, t: number): string {
  const ca = parseColor(a)
  const cb = parseColor(b)
  if (!ca || !cb) return a
  const r = Math.round(ca.r + (cb.r - ca.r) * t)
  const g = Math.round(ca.g + (cb.g - ca.g) * t)
  const bl = Math.round(ca.b + (cb.b - ca.b) * t)
  return `rgb(${r}, ${g}, ${bl})`
}
