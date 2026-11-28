import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Palette, Play, Sparkles } from 'lucide-react'
import { CANVAS_THEMES, getTheme } from '../data/canvasThemes'
import { AI_STYLES } from '../data/aiStyles'
import { ThemePreview } from '../components/ThemePreview'
import { Badge, Button, SectionLabel } from '../components/ui'
import { useStudio } from '../state/StudioContext'

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: { delay: 0.05 * i, duration: 0.5, ease: [0.22, 1, 0.36, 1] as const },
  }),
}

export default function HomePage() {
  const navigate = useNavigate()
  const { themeId, setTheme } = useStudio()

  return (
    <div>
      {/* ── Hero ───────────────────────────────────────────────── */}
      <section className="relative overflow-hidden border-b border-canvas-200 bg-canvas-50">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 12%, rgba(221,85,42,0.10), transparent 42%), radial-gradient(circle at 82% 22%, rgba(139,92,246,0.10), transparent 44%)',
          }}
        />
        <div className="relative mx-auto w-full max-w-[1400px] px-4 pb-16 pt-14 sm:px-6 sm:pb-24 sm:pt-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <motion.div variants={fadeUp} initial="hidden" animate="show" custom={0}>
                <Badge tone="ember">
                  <Sparkles size={11} />
                  AI image generation
                </Badge>
              </motion.div>

              <motion.h1
                variants={fadeUp}
                initial="hidden"
                animate="show"
                custom={1}
                className="mt-5 font-display text-[clamp(2.6rem,7vw,5rem)] leading-[0.95] tracking-tight text-canvas-900"
              >
                Draw it.
                <br />
                <span className="text-ember-600">Transform it.</span>
                <br />
                <span className="text-canvas-400">Masterpiece.</span>
              </motion.h1>

              <motion.p
                variants={fadeUp}
                initial="hidden"
                animate="show"
                custom={2}
                className="mt-6 max-w-xl text-[15px] leading-relaxed text-canvas-600 sm:text-base"
              >
                Ten completely different canvases — aged parchment, blueprint, chalkboard, pixel grid and more.
                Sketch anything, choose an art style, and AI turns your rough drawing into a finished
                piece. No accounts, no uploads, no server. It all happens in your browser.
              </motion.p>

              <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="show"
                custom={3}
                className="mt-8 flex flex-wrap items-center gap-3"
              >
                <Button variant="primary" size="lg" onClick={() => navigate('/canvas')}>
                  <Play size={16} fill="currentColor" />
                  Start drawing
                </Button>
              </motion.div>

              <motion.div
                variants={fadeUp}
                initial="hidden"
                animate="show"
                custom={4}
                className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 text-[13px] text-canvas-500"
              >
                <Stat value="10" label="Canvas environments" />
                <Stat value="20" label="AI art styles" />
                <Stat value="100%" label="Runs in your browser" />
              </motion.div>
            </div>

            {/* Hero visual: three stacked theme previews */}
            <motion.div
              initial={{ opacity: 0, y: 26, rotate: -1 }}
              animate={{ opacity: 1, y: 0, rotate: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="relative mx-auto w-full max-w-lg"
            >
              <div className="overflow-hidden rounded-2xl border border-canvas-200 bg-white shadow-float">
                <div className="flex items-center gap-1.5 border-b border-canvas-200 bg-canvas-50 px-4 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-canvas-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-canvas-300" />
                  <span className="h-2.5 w-2.5 rounded-full bg-canvas-300" />
                  <span className="ml-2 text-[11px] font-medium text-canvas-500">doodlevelse — studio</span>
                </div>
                <ThemePreview theme={getTheme('parchment')} width={640} height={480} />
              </div>

              <div className="absolute -bottom-10 -left-6 hidden w-52 overflow-hidden rounded-2xl border border-canvas-200 bg-white shadow-float sm:block">
                <ThemePreview theme={getTheme('blueprint')} width={320} height={240} />
              </div>
              <div className="absolute -right-4 -top-8 hidden w-44 overflow-hidden rounded-2xl border border-canvas-200 bg-white shadow-float sm:block">
                <ThemePreview theme={getTheme('chalkboard')} width={280} height={210} />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ── Canvas environments ───────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>Pick your surface</SectionLabel>
            <h2 className="mt-2 font-display text-3xl text-canvas-900 sm:text-4xl">
              Ten canvases that feel different
            </h2>
            <p className="mt-2 max-w-xl text-[14px] text-canvas-500">
              Each environment is a real drawing surface — its own texture, its own palette, its own brushes.
              Switch any time without losing your drawing.
            </p>
          </div>
          <Button variant="secondary" onClick={() => navigate('/canvas')}>
            Browse all ten
            <ArrowRight size={15} />
          </Button>
        </div>

        <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {CANVAS_THEMES.map((theme, i) => (
            <motion.button
              key={theme.id}
              type="button"
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ delay: i * 0.04, duration: 0.45 }}
              onClick={() => {
                setTheme(theme.id)
                navigate('/studio')
              }}
              className="group overflow-hidden rounded-2xl border border-canvas-200 bg-white text-left transition-all duration-200 hover:-translate-y-1 hover:shadow-[0_14px_34px_-18px_rgba(30,26,21,0.45)]"
            >
              <div className="relative aspect-[4/3] overflow-hidden">
                <ThemePreview theme={theme} width={440} height={330} />
                {themeId === theme.id && (
                  <span className="absolute left-2 top-2 rounded-full bg-canvas-900 px-2 py-0.5 text-[10px] font-medium text-canvas-50">
                    Active
                  </span>
                )}
              </div>
              <div className="px-3 py-2.5">
                <p className="text-[13px] font-semibold text-canvas-900">{theme.name}</p>
                <p className="mt-0.5 text-[11px] text-canvas-500">{theme.tagline}</p>
              </div>
            </motion.button>
          ))}
        </div>
      </section>

      {/* ── Styles ────────────────────────────────────────────── */}
      <section className="mx-auto w-full max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <SectionLabel>Art direction</SectionLabel>
            <h2 className="mt-2 font-display text-3xl text-canvas-900 sm:text-4xl">Twenty ways to see your sketch</h2>
          </div>
          <Button variant="secondary" onClick={() => navigate('/studio')}>
            <Palette size={15} />
            Open the studio
          </Button>
        </div>
        <div className="mt-8 flex gap-3 overflow-x-auto pb-2 no-scrollbar">
          {AI_STYLES.map((style) => (
            <div
              key={style.id}
              className="w-40 shrink-0 overflow-hidden rounded-2xl border border-canvas-200 bg-white"
            >
              <div
                className="h-20"
                style={{ background: `linear-gradient(135deg, ${style.gradient[0]}, ${style.gradient[1]})` }}
              />
              <p className="px-3 py-2.5 text-[13px] font-semibold text-canvas-900">{style.name}</p>
            </div>
          ))}
        </div>
      </section>

    </div>
  )
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-2xl leading-none text-canvas-900">{value}</p>
      <p className="mt-1 text-[12px] text-canvas-500">{label}</p>
    </div>
  )
}
