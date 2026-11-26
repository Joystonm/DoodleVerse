import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Check, Info } from 'lucide-react'
import { CANVAS_THEMES } from '../data/canvasThemes'
import { ThemePreview } from '../components/ThemePreview'
import { Badge, Button, SectionLabel } from '../components/ui'
import { useStudio } from '../state/StudioContext'
import type { ThemeId } from '../types'

export default function CanvasSelectorPage() {
  const navigate = useNavigate()
  const { themeId, setTheme } = useStudio()
  const [selected, setSelected] = useState<ThemeId>(themeId)
  const [showDetails, setShowDetails] = useState<ThemeId | null>(null)

  const theme = CANVAS_THEMES.find((t) => t.id === selected) ?? CANVAS_THEMES[0]

  const choose = (id: ThemeId) => {
    setSelected(id)
    setTheme(id)
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <SectionLabel>Step 1 of 3</SectionLabel>
        <h1 className="mt-2 font-display text-4xl text-canvas-900 sm:text-5xl">Choose your canvas</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-canvas-600">
          Every environment below is a real drawing surface — procedurally generated texture, its own colour
          palette and its own feel. Pick one to start; you can switch at any time in the studio without losing
          a single stroke.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
        {/* Grid of previews */}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {CANVAS_THEMES.map((t, i) => {
            const active = t.id === selected
            return (
              <motion.div
                key={t.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.035, duration: 0.4 }}
                onMouseEnter={() => setShowDetails(t.id)}
                onMouseLeave={() => setShowDetails((s) => (s === t.id ? null : s))}
                className={`group overflow-hidden rounded-2xl border bg-white text-left transition-all duration-200 ${
                  active
                    ? 'border-canvas-900 shadow-[0_16px_40px_-20px_rgba(30,26,21,0.55)]'
                    : 'border-canvas-200 hover:-translate-y-1 hover:border-canvas-300 hover:shadow-[0_14px_34px_-18px_rgba(30,26,21,0.4)]'
                }`}
              >
                <button
                  type="button"
                  onClick={() => choose(t.id)}
                  aria-pressed={active}
                  aria-label={`Use the ${t.name} canvas`}
                  className="relative block aspect-[16/10] w-full overflow-hidden bg-canvas-200"
                >
                  <ThemePreview theme={t} width={640} height={400} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                  {active && (
                    <motion.span
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                      className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full bg-canvas-900 text-canvas-50 shadow-lg"
                    >
                      <Check size={14} strokeWidth={3} />
                    </motion.span>
                  )}
                  <span className="absolute bottom-2.5 left-3 rounded-full bg-black/45 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                    {t.family === 'digital' ? 'Digital surface' : t.family === 'board' ? 'Board surface' : 'Paper surface'}
                  </span>
                </button>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-[15px] font-semibold text-canvas-900">
                      <button
                        type="button"
                        onClick={() => choose(t.id)}
                        className="text-left hover:underline"
                      >
                        {t.name}
                      </button>
                    </h2>
                    <button
                      type="button"
                      aria-label={`About ${t.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        setShowDetails(showDetails === t.id ? null : t.id)
                      }}
                      className="shrink-0 rounded-md p-1 text-canvas-400 transition-colors hover:bg-canvas-100 hover:text-canvas-700"
                    >
                      <Info size={14} />
                    </button>
                  </div>
                  <p className="mt-1 text-[12px] text-canvas-500">{t.tagline}</p>

                  <div className="mt-3 flex flex-wrap gap-1">
                    {t.palette.slice(0, 6).map((c) => (
                      <span
                        key={c}
                        className="h-3.5 w-3.5 rounded-full border border-canvas-200"
                        style={{ background: c }}
                      />
                    ))}
                  </div>

                  {showDetails === t.id && (
                    <motion.p
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      className="mt-3 overflow-hidden text-[12px] leading-relaxed text-canvas-600"
                    >
                      {t.description}
                    </motion.p>
                  )}
                </div>
              </motion.div>
            )
          })}
        </div>

        {/* Summary rail */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="overflow-hidden rounded-2xl border border-canvas-200 bg-white">
            <div className="aspect-[4/3] overflow-hidden bg-canvas-200">
              <ThemePreview theme={theme} width={720} height={540} />
            </div>
            <div className="p-5">
              <SectionLabel>Selected</SectionLabel>
              <h2 className="mt-1.5 font-display text-2xl text-canvas-900">{theme.name}</h2>
              <p className="mt-2 text-[13px] leading-relaxed text-canvas-600">{theme.description}</p>

              <div className="mt-4 space-y-3 border-t border-canvas-200 pt-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-canvas-500">
                    Suggested tools
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {theme.suggestedTools.map((tool) => (
                      <Badge key={tool} tone="neutral">
                        {tool}
                      </Badge>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-canvas-500">Palette</p>
                  <div className="mt-1.5 flex gap-1.5">
                    {theme.palette.map((c) => (
                      <span
                        key={c}
                        title={c}
                        className="h-6 w-6 rounded-md border border-canvas-200"
                        style={{ background: c }}
                      />
                    ))}
                  </div>
                </div>
                {theme.options.length > 0 && (
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-canvas-500">
                      Options
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {theme.options.map((opt) => (
                        <Badge key={opt.id} tone="neutral">
                          {opt.label}: {opt.values.find((v) => v.value === opt.defaultValue)?.label}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <Button
                variant="primary"
                size="lg"
                className="mt-5 w-full"
                onClick={() => {
                  setTheme(selected)
                  navigate('/studio')
                }}
              >
                Start on {theme.name}
                <ArrowRight size={16} />
              </Button>
              <p className="mt-2 text-center text-[11px] text-canvas-400">
                You can change the canvas any time from the studio.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
