import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Point, Stroke, ToolId } from '../types'
import { renderStroke, renderStrokes, REFERENCE_WIDTH } from '../lib/brushes'
import { useStudio } from '../state/StudioContext'

const SHAPE_TOOLS: ToolId[] = ['line', 'rect', 'circle']

/**
 * The drawing surface.
 *
 * Two stacked canvases: the theme texture on the bottom, the user's ink on
 * top. They stay separate so the artwork can be exported with its surface,
 * exported transparently, or the ink alone can be sent to the image API.
 */
export function DrawingCanvas({ className = '' }: { className?: string }) {
  const { strokes, brush, theme, themeOptions, commitStroke } = useStudio()

  const wrapRef = useRef<HTMLDivElement>(null)
  const bgRef = useRef<HTMLCanvasElement>(null)
  const drawRef = useRef<HTMLCanvasElement>(null)
  const committedRef = useRef<HTMLCanvasElement | null>(null)
  const currentRef = useRef<Stroke | null>(null)
  const drawingRef = useRef(false)
  const cursorRef = useRef<HTMLDivElement>(null)
  const sizeRef = useRef({ w: 0, h: 0 })

  const [cursorVisible, setCursorVisible] = useState(false)

  /* ---------------- sizing ---------------- */

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect
      sizeRef.current = { w: rect.width, h: rect.height }
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5)
      const bg = bgRef.current
      const draw = drawRef.current
      if (bg) {
        bg.width = Math.max(1, Math.round(rect.width * dpr))
        bg.height = Math.max(1, Math.round(rect.height * dpr))
      }
      if (draw) {
        draw.width = Math.max(1, Math.round(rect.width * dpr))
        draw.height = Math.max(1, Math.round(rect.height * dpr))
      }
      if (!committedRef.current) committedRef.current = document.createElement('canvas')
      const committed = committedRef.current
      committed.width = Math.max(1, Math.round(rect.width * dpr))
      committed.height = Math.max(1, Math.round(rect.height * dpr))
      // The texture has to be painted *after* the layer has a size — on the
      // first pass the canvas is still 0×0 and the render is skipped.
      paintBackgroundRef.current()
      redraw()
    })
    observer.observe(wrap)
    return () => observer.disconnect()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------------- painting ---------------- */

  const renderBackground = useCallback(() => {
    const bg = bgRef.current
    if (!bg || !bg.width) return
    const ctx = bg.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, bg.width, bg.height)
    theme.render(ctx, bg.width, bg.height, { options: themeOptions, seed: 1337 })
  }, [theme, themeOptions])

  // The resize observer is created once, so it needs a way to reach the
  // *current* renderer rather than the one captured on the first render.
  const paintBackgroundRef = useRef(renderBackground)
  paintBackgroundRef.current = renderBackground

  /** Replay every stroke onto the committed layer and copy it to the screen. */
  const redraw = useCallback(() => {
    const draw = drawRef.current
    if (!draw || !draw.width) return
    let committed = committedRef.current
    if (!committed) {
      committed = document.createElement('canvas')
      committedRef.current = committed
    }
    if (committed.width !== draw.width || committed.height !== draw.height) {
      committed.width = draw.width
      committed.height = draw.height
    }
    const cctx = committed.getContext('2d')
    if (!cctx) return
    cctx.clearRect(0, 0, committed.width, committed.height)
    renderStrokes(cctx, strokesRef.current, committed.width, committed.height)
    const ctx = draw.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, draw.width, draw.height)
    ctx.drawImage(committed, 0, 0)
  }, [])

  // Keep a ref of the strokes so `redraw` never goes stale.
  const strokesRef = useRef(strokes)
  strokesRef.current = strokes

  useLayoutEffect(() => {
    renderBackground()
    redraw()
  }, [renderBackground, redraw, strokes])

  /* ---------------- pointer handling ---------------- */

  const pointFromEvent = useCallback((e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
      p: e.pressure > 0 ? e.pressure : 0.5,
    }
  }, [])

  const renderPreview = useCallback(() => {
    const draw = drawRef.current
    const committed = committedRef.current
    if (!draw || !committed) return
    const ctx = draw.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, draw.width, draw.height)
    ctx.drawImage(committed, 0, 0)
    const current = currentRef.current
    if (current) renderStroke(ctx, current, draw.width, draw.height)
  }, [])

  const updateCursor = useCallback((e: React.PointerEvent<HTMLCanvasElement>) => {
    const el = cursorRef.current
    const wrap = wrapRef.current
    if (!el || !wrap) return
    const rect = wrap.getBoundingClientRect()
    el.style.left = `${e.clientX - rect.left}px`
    el.style.top = `${e.clientY - rect.top}px`
  }, [])

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      const canvas = drawRef.current
      if (!canvas) return
      e.currentTarget.setPointerCapture(e.pointerId)
      drawingRef.current = true

      const point = pointFromEvent(e)
      const stroke: Stroke = {
        id: `s_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`,
        tool: brush.tool,
        color: brush.tool === 'eraser' ? brush.color : brush.color,
        size: brush.size,
        opacity: brush.opacity,
        points: [point],
        seed: Math.floor(Math.random() * 0xffffffff),
        shape: SHAPE_TOOLS.includes(brush.tool) ? (brush.tool as 'line' | 'rect' | 'circle') : undefined,
      }
      currentRef.current = stroke
      renderPreview()
      setCursorVisible(true)
    },
    [brush, pointFromEvent, renderPreview],
  )

  const onPointerMove = useCallback(
    (e: React.PointerEvent<HTMLCanvasElement>) => {
      updateCursor(e)
      if (!drawingRef.current) return
      const current = currentRef.current
      if (!current) return
      const point = pointFromEvent(e)
      const last = current.points[current.points.length - 1]
      // Skip sub-pixel jitter so the vector data stays small.
      if (last && Math.abs(last.x - point.x) < 0.0006 && Math.abs(last.y - point.y) < 0.0006) return
      current.points.push(point)
      renderPreview()
    },
    [pointFromEvent, renderPreview, updateCursor],
  )

  const endStroke = useCallback(() => {
    if (!drawingRef.current) return
    drawingRef.current = false
    const current = currentRef.current
    currentRef.current = null
    if (!current) return
    const isShape = Boolean(current.shape)
    if (isShape && current.points.length < 2) {
      renderPreview()
      return
    }
    if (!isShape && current.points.length === 1) {
      // A tap with a freehand tool still leaves a dot.
      commitStroke(current)
      return
    }
    commitStroke(current)
  }, [commitStroke, renderPreview])

  const onPointerUp = useCallback(() => endStroke(), [endStroke])

  const onPointerLeave = useCallback(() => {
    setCursorVisible(false)
  }, [])

  /* ---------------- keyboard shortcuts ---------------- */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) window.dispatchEvent(new CustomEvent('dv:redo'))
        else window.dispatchEvent(new CustomEvent('dv:undo'))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const cursorSize = brush.tool === 'eraser' ? brush.size * 2 : brush.size
  const cursorPx = (cursorSize / REFERENCE_WIDTH) * (sizeRef.current.w || 800)

  return (
    <div
      ref={wrapRef}
      className={`relative w-full select-none overflow-hidden rounded-xl ${className}`}
      style={{ aspectRatio: '4 / 3', touchAction: 'none' }}
    >
      <canvas ref={bgRef} className="absolute inset-0 h-full w-full" aria-hidden />
      <canvas
        ref={drawRef}
        className="absolute inset-0 h-full w-full"
        style={{ cursor: 'none', touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={endStroke}
        onPointerLeave={onPointerLeave}
        onPointerEnter={() => setCursorVisible(true)}
        onContextMenu={(e) => e.preventDefault()}
      />

      {/* Brush cursor */}
      <div
        ref={cursorRef}
        aria-hidden
        className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2 rounded-full border"
        style={{
          width: Math.max(4, cursorPx),
          height: Math.max(4, cursorPx),
          borderColor: theme.tone === 'dark' ? 'rgba(255,255,255,0.85)' : 'rgba(30,26,21,0.7)',
          boxShadow: theme.tone === 'dark' ? '0 0 0 1px rgba(0,0,0,0.35)' : '0 0 0 1px rgba(255,255,255,0.5)',
          opacity: cursorVisible ? 1 : 0,
          transition: 'opacity 120ms ease',
        }}
      />
    </div>
  )
}
