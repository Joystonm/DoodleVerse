import { useState } from 'react'
import { Pipette } from 'lucide-react'
import { useStudio } from '../state/StudioContext'
import { Slider, SectionLabel } from './ui'
import { SIZE_MAX, SIZE_MIN } from '../lib/brushes'

/** Extra swatches available on every surface, on top of the theme palette. */
const UNIVERSAL = ['#111827', '#4b5563', '#9ca3af', '#ffffff']

export function BrushPanel() {
  const { brush, setBrush, theme } = useStudio()
  const [custom, setCustom] = useState(brush.color)

  const palette = [...theme.palette, ...UNIVERSAL.filter((c) => !theme.palette.includes(c))]

  return (
    <div className="space-y-5">
      <div>
        <SectionLabel className="mb-2.5">Colour</SectionLabel>
        <div className="grid grid-cols-8 gap-1.5">
          {palette.map((color) => {
            const active = color.toLowerCase() === brush.color.toLowerCase()
            return (
              <button
                key={color}
                type="button"
                onClick={() => setBrush({ color })}
                title={color}
                aria-label={`Use colour ${color}`}
                className={`aspect-square w-full rounded-lg border transition-transform duration-150 hover:scale-110 ${
                  active
                    ? 'border-canvas-900 ring-2 ring-canvas-900/15 ring-offset-1 ring-offset-white'
                    : 'border-canvas-200'
                }`}
                style={{ background: color }}
              />
            )
          })}
        </div>

        <div className="mt-3 flex items-center gap-2">
          <label className="flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-canvas-200 px-2.5 text-xs font-medium text-canvas-600 transition-colors hover:border-canvas-300 hover:text-canvas-900">
            <Pipette size={14} />
            <span className="tabular" style={{ color: brush.color }}>
              {brush.color.toUpperCase()}
            </span>
            <input
              type="color"
              value={custom}
              onChange={(e) => {
                setCustom(e.target.value)
                setBrush({ color: e.target.value })
              }}
              className="h-6 w-6 rounded-md border border-canvas-200"
            />
          </label>
        </div>
      </div>

      <div className="space-y-3.5">
        <Slider
          label="Brush size"
          min={SIZE_MIN}
          max={SIZE_MAX}
          step={1}
          value={brush.size}
          onChange={(size) => setBrush({ size })}
          format={(v) => `${v}px`}
        />
        <Slider
          label="Opacity"
          min={0.05}
          max={1}
          step={0.05}
          value={brush.opacity}
          onChange={(opacity) => setBrush({ opacity })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
      </div>
    </div>
  )
}
