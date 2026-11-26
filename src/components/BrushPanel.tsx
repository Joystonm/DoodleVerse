import { useState } from 'react'
import { Pipette } from 'lucide-react'
import { useStudio } from '../state/StudioContext'
import { Slider, SectionLabel } from './ui'
import { SIZE_MAX, SIZE_MIN } from '../lib/brushes'

/** Extra swatches available on every surface, on top of the theme palette. */
const UNIVERSAL = ['#111827', '#4b5563', '#9ca3af', '#ffffff']

/**
 * Brush controls.
 *
 * `section` lets the studio split the panel across breakpoints: the colour
 * swatches stay inline next to the tools, while the sliders live in the
 * mobile settings sheet where there is room for them.
 */
export function BrushPanel({ section = 'all' }: { section?: 'colour' | 'size' | 'all' }) {
  const { brush, setBrush, theme } = useStudio()
  const [custom, setCustom] = useState(brush.color)

  const palette = [...theme.palette, ...UNIVERSAL.filter((c) => !theme.palette.includes(c))]

  return (
    <div className="space-y-5">
      {section !== 'size' && (
        <div>
          <SectionLabel className="mb-2.5">Colour</SectionLabel>
          <div className="grid grid-cols-6 gap-1.5">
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

          {/* Custom colour — a swatch that opens the native picker, with the
              hex value alongside so the exact colour is always readable. */}
          <div className="mt-3 flex items-center gap-2.5 rounded-xl bg-canvas-50 px-2.5 py-2">
            <label className="relative h-7 w-7 shrink-0 cursor-pointer overflow-hidden rounded-lg border border-canvas-200 shadow-[0_1px_2px_rgba(30,26,21,0.06)]">
              <span className="absolute inset-0" style={{ background: brush.color }} />
              <input
                type="color"
                value={custom}
                onChange={(e) => {
                  setCustom(e.target.value)
                  setBrush({ color: e.target.value })
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label="Pick a custom colour"
              />
            </label>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold leading-tight text-canvas-700">Custom colour</p>
              <p className="tabular text-[10px] leading-tight text-canvas-400">
                {brush.color.toUpperCase()}
              </p>
            </div>
            <Pipette size={14} className="shrink-0 text-canvas-300" />
          </div>
        </div>
      )}

      {section !== 'colour' && (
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
      )}
    </div>
  )
}
