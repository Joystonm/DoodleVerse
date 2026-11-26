/**
 * The drawing engine.
 *
 * Strokes are stored as vector data (not pixels), which means:
 *  - undo / redo is exact and unlimited,
 *  - a resize replays the drawing at the new size with no loss,
 *  - the theme can change without touching the artwork,
 *  - procedural brushes (spray, watercolour, chalk) replay deterministically
 *    because each stroke carries its own seed.
 */

import type { Point, Stroke, ToolId } from '../types'
import { mulberry32, rand } from './rng'

/** Reference width used to normalise brush sizes across canvas sizes. */
export const REFERENCE_WIDTH = 1000

export interface BrushSpec {
  tool: ToolId
  color: string
  size: number
  opacity: number
}

/** Size bounds, expressed in the same units as `Stroke.size`. */
export const SIZE_MIN = 1
export const SIZE_MAX = 120

export function clampSize(size: number): number {
  return Math.max(SIZE_MIN, Math.min(SIZE_MAX, size))
}

/** Convert a normalised point into canvas pixels. */
function px(p: Point, w: number, h: number): [number, number] {
  return [p.x * w, p.y * h]
}

/** Trace a smooth curve through the given points using midpoint quadratics. */
function tracePath(ctx: CanvasRenderingContext2D, pts: [number, number][]): void {
  if (pts.length === 0) return
  ctx.beginPath()
  if (pts.length === 1) {
    ctx.moveTo(pts[0][0], pts[0][1])
    ctx.lineTo(pts[0][0] + 0.01, pts[0][1])
    return
  }
  ctx.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2
    const my = (pts[i][1] + pts[i + 1][1]) / 2
    ctx.quadraticCurveTo(pts[i][0], pts[i][1], mx, my)
  }
  const last = pts[pts.length - 1]
  const prev = pts[pts.length - 2]
  ctx.quadraticCurveTo(prev[0], prev[1], last[0], last[1])
}

/* ------------------------------------------------------------------ */
/* Individual brush simulations                                        */
/* ------------------------------------------------------------------ */

function drawSmoothLine(
  ctx: CanvasRenderingContext2D,
  pts: [number, number][],
  width: number,
  color: string,
  opacity: number,
): void {
  if (pts.length < 2) {
    if (pts.length === 1) {
      ctx.save()
      ctx.globalAlpha = opacity
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.arc(pts[0][0], pts[0][1], Math.max(0.5, width / 2), 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    return
  }
  ctx.save()
  ctx.globalAlpha = opacity
  ctx.strokeStyle = color
  ctx.lineWidth = Math.max(0.4, width)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  tracePath(ctx, pts)
  ctx.stroke()
  ctx.restore()
}

function drawPencil(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (!pts.length) return
  const scale = w / REFERENCE_WIDTH
  const rng = mulberry32(s.seed)
  const width = Math.max(0.6, s.size * scale * 0.55)

  drawSmoothLine(ctx, pts, width, s.color, s.opacity * 0.5)

  // Graphite speckle along the path.
  ctx.save()
  ctx.fillStyle = s.color
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2))
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t
      const count = Math.round(1 + s.size * scale * 0.05)
      for (let c = 0; c < count; c++) {
        const a = rand(rng, 0, Math.PI * 2)
        const r = rand(rng, 0, width * 0.9)
        ctx.globalAlpha = s.opacity * rand(rng, 0.08, 0.3)
        ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1)
      }
    }
  }
  ctx.restore()
}

function drawMarker(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  const scale = w / REFERENCE_WIDTH
  const width = Math.max(1.5, s.size * scale * 1.7)
  drawSmoothLine(ctx, pts, width, s.color, s.opacity * 0.36)
  drawSmoothLine(ctx, pts, width * 0.45, s.color, s.opacity * 0.24)
}

function drawBrush(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (pts.length < 2) {
    drawSmoothLine(ctx, pts, Math.max(1, s.size * (w / REFERENCE_WIDTH)), s.color, s.opacity)
    return
  }
  const scale = w / REFERENCE_WIDTH
  const base = Math.max(0.8, s.size * scale)
  ctx.save()
  ctx.strokeStyle = s.color
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  for (let i = 0; i < pts.length - 1; i++) {
    const t = i / Math.max(1, pts.length - 2)
    // Taper in at the start, hold through the body, taper out at the end.
    const taper = Math.min(1, t * 4) * Math.min(1, (1 - t) * 4)
    const pressure = 0.55 + 0.45 * (s.points[i]?.p ?? 0.5)
    ctx.globalAlpha = s.opacity
    ctx.lineWidth = Math.max(0.6, base * (0.35 + 0.65 * taper) * pressure)
    ctx.beginPath()
    ctx.moveTo(pts[i][0], pts[i][1])
    ctx.lineTo(pts[i + 1][0], pts[i + 1][1])
    ctx.stroke()
  }
  ctx.restore()
}

function drawSpray(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (!pts.length) return
  const scale = w / REFERENCE_WIDTH
  const rng = mulberry32(s.seed)
  const radius = Math.max(3, s.size * scale * 1.5)
  const density = Math.max(4, Math.round(s.size * scale * 0.9))

  ctx.save()
  ctx.fillStyle = s.color
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const dist = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.max(1, Math.ceil(dist / Math.max(2, radius * 0.22)))
    for (let k = 0; k < steps; k++) {
      const t = k / steps
      const cx = x0 + (x1 - x0) * t
      const cy = y0 + (y1 - y0) * t
      for (let d = 0; d < density; d++) {
        const a = rand(rng, 0, Math.PI * 2)
        const r = radius * Math.sqrt(rng())
        ctx.globalAlpha = s.opacity * rand(rng, 0.06, 0.3)
        const sz = rand(rng, 0.7, 2.1)
        ctx.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, sz, sz)
      }
    }
  }
  ctx.restore()
}

function drawWatercolor(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (!pts.length) return
  const scale = w / REFERENCE_WIDTH
  const rng = mulberry32(s.seed)
  const radius = Math.max(6, s.size * scale * 1.25)

  ctx.save()
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const dist = Math.hypot(x1 - x0, y1 - y0)
    const steps = Math.max(1, Math.ceil(dist / (radius * 0.28)))
    for (let k = 0; k <= steps; k++) {
      const t = k / steps
      const cx = x0 + (x1 - x0) * t + rand(rng, -radius * 0.22, radius * 0.22)
      const cy = y0 + (y1 - y0) * t + rand(rng, -radius * 0.22, radius * 0.22)
      const r = radius * rand(rng, 0.7, 1.15)

      // Translucent pigment pool.
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r)
      g.addColorStop(0, hexAlpha(s.color, s.opacity * 0.16))
      g.addColorStop(0.6, hexAlpha(s.color, s.opacity * 0.09))
      g.addColorStop(1, hexAlpha(s.color, 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.arc(cx, cy, r, 0, Math.PI * 2)
      ctx.fill()

      // Edge darkening where the pigment dries.
      if (rng() > 0.62) {
        ctx.strokeStyle = hexAlpha(s.color, s.opacity * 0.12)
        ctx.lineWidth = Math.max(0.6, r * 0.07)
        ctx.beginPath()
        ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  ctx.restore()
}

function drawChalk(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (!pts.length) return
  const scale = w / REFERENCE_WIDTH
  const rng = mulberry32(s.seed)
  const width = Math.max(1.5, s.size * scale * 1.5)
  const step = Math.max(2, width * 0.42)

  ctx.save()
  ctx.strokeStyle = s.color
  ctx.lineCap = 'round'

  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i]
    const [x1, y1] = pts[i + 1]
    const dist = Math.hypot(x1 - x0, y1 - y0)
    const n = Math.max(1, Math.floor(dist / step))
    for (let k = 0; k < n; k++) {
      if (rng() > 0.72) continue // gap in the chalk
      const t0 = k / n
      const t1 = (k + rng() * 0.8 + 0.2) / n
      const ax = x0 + (x1 - x0) * t0
      const ay = y0 + (y1 - y0) * t0
      const bx = x0 + (x1 - x0) * Math.min(1, t1)
      const by = y0 + (y1 - y0) * Math.min(1, t1)
      ctx.globalAlpha = s.opacity * rand(rng, 0.25, 0.75)
      ctx.lineWidth = width * rand(rng, 0.7, 1.15)
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.stroke()
    }
  }

  // Dust residue.
  ctx.fillStyle = s.color
  for (let i = 0; i < pts.length; i++) {
    const [x, y] = pts[i]
    for (let d = 0; d < 6; d++) {
      ctx.globalAlpha = s.opacity * rand(rng, 0.03, 0.16)
      const a = rand(rng, 0, Math.PI * 2)
      const r = rand(rng, 0, width * 1.6)
      ctx.fillRect(x + Math.cos(a) * r, y + Math.sin(a) * r, 1.4, 1.4)
    }
  }
  ctx.restore()
}

function drawPixel(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (!pts.length) return
  const scale = w / REFERENCE_WIDTH
  const cell = Math.max(2, Math.round(s.size * scale))

  ctx.save()
  ctx.fillStyle = s.color
  const seen = new Set<string>()
  for (const [x, y] of pts) {
    const cx = Math.floor(x / cell) * cell
    const cy = Math.floor(y / cell) * cell
    const key = `${cx},${cy}`
    if (seen.has(key)) continue
    seen.add(key)
    ctx.globalAlpha = s.opacity
    ctx.fillRect(cx, cy, cell, cell)
  }
  ctx.restore()
}

function drawEraser(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  const scale = w / REFERENCE_WIDTH
  const width = Math.max(2, s.size * scale * 2)
  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  ctx.globalAlpha = 1
  ctx.strokeStyle = '#000'
  ctx.fillStyle = '#000'
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (pts.length === 1) {
    ctx.beginPath()
    ctx.arc(pts[0][0], pts[0][1], width / 2, 0, Math.PI * 2)
    ctx.fill()
  } else {
    tracePath(ctx, pts)
    ctx.stroke()
  }
  ctx.restore()
}

function drawShape(ctx: CanvasRenderingContext2D, s: Stroke, w: number, h: number): void {
  const pts = s.points.map((p) => px(p, w, h))
  if (pts.length === 0) return
  const scale = w / REFERENCE_WIDTH
  const width = Math.max(0.8, s.size * scale)
  const [x0, y0] = pts[0]
  const [x1, y1] = pts[pts.length - 1]

  ctx.save()
  ctx.strokeStyle = s.color
  ctx.globalAlpha = s.opacity
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (s.shape === 'line') {
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
  } else if (s.shape === 'rect') {
    ctx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.abs(x1 - x0), Math.abs(y1 - y0))
  } else if (s.shape === 'circle') {
    const cx = (x0 + x1) / 2
    const cy = (y0 + y1) / 2
    ctx.ellipse(cx, cy, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2, 0, 0, Math.PI * 2)
  }
  ctx.stroke()
  ctx.restore()
}

/* ------------------------------------------------------------------ */

/** Render a single stroke onto the given context. */
export function renderStroke(
  ctx: CanvasRenderingContext2D,
  s: Stroke,
  w: number,
  h: number,
): void {
  switch (s.tool) {
    case 'pen':
      drawSmoothLine(ctx, s.points.map((p) => px(p, w, h)), Math.max(0.7, s.size * (w / REFERENCE_WIDTH)), s.color, s.opacity)
      break
    case 'pencil':
      drawPencil(ctx, s, w, h)
      break
    case 'marker':
      drawMarker(ctx, s, w, h)
      break
    case 'brush':
      drawBrush(ctx, s, w, h)
      break
    case 'spray':
      drawSpray(ctx, s, w, h)
      break
    case 'watercolor':
      drawWatercolor(ctx, s, w, h)
      break
    case 'chalk':
      drawChalk(ctx, s, w, h)
      break
    case 'pixel':
      drawPixel(ctx, s, w, h)
      break
    case 'eraser':
      drawEraser(ctx, s, w, h)
      break
    case 'line':
    case 'rect':
    case 'circle':
      drawShape(ctx, s, w, h)
      break
  }
}

/** Render every stroke in order — used for undo, redo, resize and export. */
export function renderStrokes(
  ctx: CanvasRenderingContext2D,
  strokes: Stroke[],
  w: number,
  h: number,
): void {
  for (const s of strokes) renderStroke(ctx, s, w, h)
}

/** Convert a hex colour to rgba with the given alpha. */
function hexAlpha(color: string, alpha: number): string {
  const a = Math.max(0, Math.min(1, alpha))
  const c = color.trim()
  if (c.startsWith('#')) {
    const hex = c.slice(1)
    const full = hex.length === 3 ? hex.split('').map((ch) => ch + ch).join('') : hex
    const r = parseInt(full.slice(0, 2), 16)
    const g = parseInt(full.slice(2, 4), 16)
    const b = parseInt(full.slice(4, 6), 16)
    return `rgba(${r}, ${g}, ${b}, ${a})`
  }
  const m = c.match(/^rgba?\(([^)]+)\)$/)
  if (m) {
    const parts = m[1].split(',').map((p) => parseFloat(p.trim()))
    return `rgba(${parts[0]}, ${parts[1]}, ${parts[2]}, ${a})`
  }
  return c
}

/**
 * Bounding box of all inked pixels, used to crop the subject out of the
 * drawing before it is sent to the model.
 */
export function inkBounds(ctx: CanvasRenderingContext2D, w: number, h: number): { x: number; y: number; w: number; h: number } | null {
  const data = ctx.getImageData(0, 0, w, h).data
  let minX = w
  let minY = h
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 8) {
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
