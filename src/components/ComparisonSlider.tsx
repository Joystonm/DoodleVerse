import { useRef, useState } from 'react'
import { MoveHorizontal } from 'lucide-react'

/**
 * A draggable split view between the original drawing and the transformed
 * artwork.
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
  const [position, setPosition] = useState(50)
  const [dragging, setDragging] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const update = (clientX: number) => {
    const el = ref.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const pct = ((clientX - rect.left) / rect.width) * 100
    setPosition(Math.max(0, Math.min(100, pct)))
  }

  return (
    <div
      ref={ref}
      className={`relative select-none overflow-hidden rounded-2xl bg-canvas-900 ${className}`}
      style={{ aspectRatio: '4 / 3' }}
      onPointerDown={(e) => {
        setDragging(true)
        ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
        update(e.clientX)
      }}
      onPointerMove={(e) => {
        if (dragging) update(e.clientX)
      }}
      onPointerUp={() => setDragging(false)}
      onPointerCancel={() => setDragging(false)}
    >
      <img
        src={generated}
        alt={generatedLabel}
        draggable={false}
        className="absolute inset-0 h-full w-full object-cover"
      />
      <div className="absolute inset-0 overflow-hidden" style={{ width: `${position}%` }}>
        <img
          src={original}
          alt={originalLabel}
          draggable={false}
          className="absolute inset-0 h-full w-full object-cover"
          style={{ width: ref.current?.clientWidth ?? '100%', maxWidth: 'none' }}
        />
      </div>

      {/* Divider */}
      <div
        className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.4)]"
        style={{ left: `${position}%` }}
      />
      <div
        className="pointer-events-none absolute top-1/2 grid h-9 w-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/70 bg-white/90 shadow-lg"
        style={{ left: `${position}%` }}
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
