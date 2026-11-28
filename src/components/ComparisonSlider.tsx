import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { MoveHorizontal } from 'lucide-react'

/**
 * A draggable split view between the original drawing and the transformed
 * artwork.
 *
 * The handle is driven imperatively through a CSS custom property rather than
 * React state. A drag fires pointermove far faster than React can re-render,
 * and re-rendering two full-size images on every frame is exactly what makes
 * a comparison slider feel sticky. The bounding rect is measured once per
 * gesture instead of on every move, so the drag never triggers a layout read
 * halfway through.
 */
export function ComparisonSlider({
  original,
  generated,
  originalLabel = 'Original',
  generatedLabel = 'Transformed',
  className = '',
}: {
  original: string
  generated: string
  originalLabel?: string
  generatedLabel?: string
  className?: string
}) {
  /** The committed position — the source of truth outside a drag. */
  const [position, setPosition] = useState(50)
  const [dragging, setDragging] = useState(false)

  const containerRef = useRef<HTMLDivElement>(null)
  const rectRef = useRef<DOMRect | null>(null)
  const draggingRef = useRef(false)
  const pendingRef = useRef(50)
  const frameRef = useRef<number | null>(null)

  /** Write the position straight to the DOM on the next frame. */
  const apply = useCallback((pct: number) => {
    const clamped = Math.max(0, Math.min(100, pct))
    pendingRef.current = clamped
    if (frameRef.current !== null) return
    frameRef.current = window.requestAnimationFrame(() => {
      frameRef.current = null
      containerRef.current?.style.setProperty('--pos', `${pendingRef.current}%`)
    })
  }, [])

  // Keep the DOM in step with the committed position.
  useLayoutEffect(() => {
    containerRef.current?.style.setProperty('--pos', `${position}%`)
  }, [position])

  useEffect(
    () => () => {
      if (frameRef.current !== null) window.cancelAnimationFrame(frameRef.current)
    },
    [],
  )

  // A different pair of images deserves a fresh start in the middle.
  useEffect(() => {
    pendingRef.current = 50
    setPosition(50)
  }, [original, generated])

  const positionFromPointer = useCallback(
    (clientX: number) => {
      const rect = rectRef.current
      if (!rect || rect.width === 0) return
      apply(((clientX - rect.left) / rect.width) * 100)
    },
    [apply],
  )

  const endDrag = useCallback(() => {
    if (!draggingRef.current) return
    draggingRef.current = false
    setDragging(false)
    setPosition(pendingRef.current)
  }, [])

  return (
    <div
      ref={containerRef}
      className={`relative select-none overflow-hidden rounded-2xl bg-canvas-900 ${
        dragging ? 'cursor-grabbing' : 'cursor-ew-resize'
      } ${className}`}
      style={{ aspectRatio: '4 / 3', touchAction: 'none' }}
      role="slider"
      tabIndex={0}
      aria-label={`Compare ${originalLabel} with ${generatedLabel}`}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(position)}
      onPointerDown={(e) => {
        e.preventDefault()
        // Measure once, at the start of the gesture.
        rectRef.current = containerRef.current?.getBoundingClientRect() ?? null
        draggingRef.current = true
        setDragging(true)
        e.currentTarget.setPointerCapture(e.pointerId)
        positionFromPointer(e.clientX)
      }}
      onPointerMove={(e) => {
        if (!draggingRef.current) return
        positionFromPointer(e.clientX)
      }}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
      onKeyDown={(e) => {
        const step = e.shiftKey ? 10 : 2
        let next = pendingRef.current
        if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next -= step
        else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next += step
        else if (e.key === 'Home') next = 0
        else if (e.key === 'End') next = 100
        else return
        e.preventDefault()
        const clamped = Math.max(0, Math.min(100, next))
        pendingRef.current = clamped
        apply(clamped)
        setPosition(clamped)
      }}
    >
      <img
        src={generated}
        alt={generatedLabel}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/*
        The original sits on top and is revealed by a clip, so it stays
        pixel-aligned with the artwork instead of being scaled to fit the
        clipped area — which is what made the wipe look like a squash.
      */}
      <div
        className="absolute inset-0"
        style={{ clipPath: 'inset(0 calc(100% - var(--pos, 50%)) 0 0)' }}
      >
        <img
          src={original}
          alt={originalLabel}
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
        />
      </div>

      {/* Divider */}
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.4)]"
        style={{ left: 'var(--pos, 50%)' }}
      />
      <div
        className="pointer-events-none absolute top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/70 bg-white/90 shadow-lg"
        style={{ left: 'var(--pos, 50%)' }}
      >
        <MoveHorizontal size={15} className="text-canvas-800" />
      </div>

      <span className="pointer-events-none absolute left-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
        {originalLabel}
      </span>
      <span className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
        {generatedLabel}
      </span>
    </div>
  )
}
