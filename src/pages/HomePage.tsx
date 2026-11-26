import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Flame,
  Images,
  Layers,
  Palette,
  Play,
  Sparkles,
  Trophy,
  WandSparkles,
} from 'lucide-react'
import { CANVAS_THEMES, getTheme } from '../data/canvasThemes'
import { AI_STYLES } from '../data/aiStyles'
import { ThemePreview } from '../components/ThemePreview'
import { ArtworkImage } from '../components/ArtworkImage'
import { useArtworks } from '../hooks/useGallery'
import { Badge, Button, Card, SectionLabel } from '../components/ui'
import { computeAchievements, dateKey, getDailyChallenge, loadProgress } from '../lib/challengeEngine'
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
  const { artworks, loading } = useArtworks()
  const [progress, setProgress] = useState(() => loadProgress())

  useEffect(() => {
    setProgress(loadProgress())
  }, [artworks.length])

  const daily = useMemo(() => getDailyChallenge(dateKey()), [])
  const achievements = useMemo(() => computeAchievements(progress), [progress])
  const unlockedCount = achievements.filter((a) => a.unlocked).length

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
                  Powered by MiniMax image generation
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
                Sketch anything, choose an art style, and MiniMax turns your rough drawing into a finished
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
                <Button variant="secondary" size="lg" onClick={() => navigate('/challenges')}>
                  <Trophy size={16} />
                  Daily challenge
                </Button>
                <Link
                  to="/gallery"
                  className="inline-flex h-12 items-center gap-2 px-2 text-sm font-medium text-canvas-600 transition-colors hover:text-canvas-900"
                >
                  <Images size={16} />
                  My gallery
                  <ArrowRight size={14} />
                </Link>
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

      {/* ── Daily challenge + progress ────────────────────────── */}
      <section className="border-y border-canvas-200 bg-canvas-100/50">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-16 sm:px-6">
          <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
            <Card className="relative overflow-hidden p-6 sm:p-8">
              <div
                className="pointer-events-none absolute inset-0 opacity-70"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 88% 12%, rgba(139,92,246,0.12), transparent 46%), radial-gradient(circle at 6% 92%, rgba(221,85,42,0.10), transparent 44%)',
                }}
              />
              <div className="relative">
                <div className="flex items-center gap-2">
                  <Trophy size={15} className="text-ember-600" />
                  <SectionLabel className="text-ember-600">Today&rsquo;s challenge</SectionLabel>
                </div>
                <h3 className="mt-3 font-display text-3xl text-canvas-900 sm:text-4xl">
                  &ldquo;{daily.prompt}&rdquo;
                </h3>
                <p className="mt-2 text-[14px] text-canvas-500">{daily.hint}</p>
                <div className="mt-5 flex flex-wrap items-center gap-2">
                  <Badge tone="neutral">{daily.category}</Badge>
                  <Badge tone="neutral">{daily.difficulty}</Badge>
                  <Button variant="primary" className="ml-auto" onClick={() => navigate('/challenges')}>
                    Take the challenge
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </div>
            </Card>

            <Card className="p-6 sm:p-8">
              <div className="flex items-center gap-2">
                <Flame size={15} className="text-ember-600" />
                <SectionLabel>Your progress</SectionLabel>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-3">
                <Metric value={progress.streak} label="Day streak" />
                <Metric value={progress.bestStreak} label="Best streak" />
                <Metric value={progress.artworksSaved} label="Saved" />
              </div>
              <div className="mt-5 border-t border-canvas-200 pt-4">
                <p className="text-[13px] text-canvas-600">
                  <span className="font-semibold text-canvas-900">{unlockedCount}</span> of {achievements.length}{' '}
                  achievements unlocked
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-canvas-200">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${(unlockedCount / achievements.length) * 100}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.8, ease: 'easeOut' }}
                    className="h-full rounded-full bg-gradient-to-r from-ember-500 to-magic-500"
                  />
                </div>
                <Button variant="ghost" size="sm" className="mt-3 px-0" onClick={() => navigate('/challenges')}>
                  See all achievements
                  <ArrowRight size={13} />
                </Button>
              </div>
            </Card>
          </div>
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

      {/* ── Recent creations ──────────────────────────────────── */}
      <section className="border-t border-canvas-200 bg-canvas-100/50">
        <div className="mx-auto w-full max-w-[1400px] px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel>Your gallery</SectionLabel>
              <h2 className="mt-2 font-display text-3xl text-canvas-900">Recent creations</h2>
            </div>
            <Button variant="secondary" onClick={() => navigate('/gallery')}>
              Open gallery
              <ArrowRight size={15} />
            </Button>
          </div>

          <div className="mt-8">
            {loading ? (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[0, 1, 2, 3].map((i) => (
                  <div key={i} className="aspect-square animate-pulse rounded-2xl bg-canvas-200" />
                ))}
              </div>
            ) : artworks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-canvas-300 bg-white/60 px-6 py-14 text-center">
                <Layers size={22} className="mx-auto mb-3 text-canvas-300" />
                <p className="text-sm font-medium text-canvas-700">Nothing here yet</p>
                <p className="mx-auto mt-1 max-w-sm text-[13px] text-canvas-500">
                  Finish a drawing in the studio and save it — it will appear here, stored entirely on your
                  device.
                </p>
                <Button variant="primary" className="mt-5" onClick={() => navigate('/canvas')}>
                  <WandSparkles size={15} />
                  Make your first artwork
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {artworks.slice(0, 4).map((art) => (
                  <Link
                    key={art.id}
                    to="/gallery"
                    className="group overflow-hidden rounded-2xl border border-canvas-200 bg-white transition-all hover:-translate-y-1 hover:shadow-[0_14px_34px_-18px_rgba(30,26,21,0.4)]"
                  >
                    <div className="aspect-square overflow-hidden bg-canvas-100">
                      <ArtworkImage
                        blob={art.artworkBlobs[0] ?? art.compositeBlob ?? art.drawingBlob}
                        alt={art.title}
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                      />
                    </div>
                    <div className="px-3 py-2.5">
                      <p className="truncate text-[13px] font-semibold text-canvas-900">{art.title}</p>
                      <p className="mt-0.5 text-[11px] text-canvas-500">{art.styleName}</p>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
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

function Metric({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-xl border border-canvas-200 bg-canvas-50 px-3 py-2.5">
      <p className="tabular font-display text-2xl leading-none text-canvas-900">{value}</p>
      <p className="mt-1 text-[11px] text-canvas-500">{label}</p>
    </div>
  )
}
