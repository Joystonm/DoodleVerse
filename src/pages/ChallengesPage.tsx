import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  CalendarCheck,
  Clock,
  Dices,
  Flame,
  Lightbulb,
  Play,
  Square,
  Timer,
  Trophy,
} from 'lucide-react'
import { Badge, Button, Card, SectionLabel } from '../components/ui'
import { getIcon } from '../components/icons'
import { CATEGORIES, CHALLENGES, DIFFICULTY_META, DIFFICULTIES } from '../data/challenges'
import type { Challenge, Difficulty } from '../types'
import {
  computeAchievements,
  dateKey,
  getDailyChallenge,
  loadProgress,
  randomChallenge,
} from '../lib/challengeEngine'
import { useStudio } from '../state/StudioContext'

function formatMs(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function ChallengesPage() {
  const navigate = useNavigate()
  const { activeChallenge, startChallenge, endChallenge, strokes } = useStudio()
  const [progress, setProgress] = useState(() => loadProgress())
  const [difficulty, setDifficulty] = useState<Difficulty | 'all'>('all')
  const [current, setCurrent] = useState<Challenge>(() => getDailyChallenge(dateKey()))
  const [now, setNow] = useState(() => Date.now())
  const [finished, setFinished] = useState<{ prompt: string; at: number } | null>(null)

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    setProgress(loadProgress())
  }, [finished])

  const achievements = useMemo(() => computeAchievements(progress), [progress])
  const daily = useMemo(() => getDailyChallenge(dateKey()), [])

  const limitMs = activeChallenge ? DIFFICULTY_META[activeChallenge.challenge.difficulty].minutes * 60_000 : 0
  const remaining = activeChallenge ? Math.max(0, activeChallenge.startedAt + limitMs - now) : 0
  const elapsed = activeChallenge ? now - activeChallenge.startedAt : 0

  // Auto-complete when the countdown reaches zero.
  useEffect(() => {
    if (!activeChallenge) return
    if (remaining > 0) return
    const challenge = activeChallenge.challenge
    endChallenge(elapsed)
    setFinished({ prompt: challenge.prompt, at: Date.now() })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remaining, activeChallenge])

  const begin = (challenge: Challenge) => {
    startChallenge(challenge, dateKey())
    setFinished(null)
    navigate('/studio')
  }

  const finishNow = () => {
    if (!activeChallenge) return
    const challenge = activeChallenge.challenge
    const used = Date.now() - activeChallenge.startedAt
    endChallenge(used)
    setFinished({ prompt: challenge.prompt, at: Date.now() })
  }

  const shuffle = () => {
    setCurrent(randomChallenge(difficulty === 'all' ? undefined : difficulty))
  }

  const todayKey = dateKey()
  const completedToday = progress.completedDays.includes(todayKey)

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="max-w-2xl">
        <SectionLabel>Game mode</SectionLabel>
        <h1 className="mt-2 font-display text-4xl text-canvas-900 sm:text-5xl">Drawing challenges</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-canvas-600">
          A prompt, a countdown and a streak to protect. Complete a challenge to extend your streak and unlock
          achievements — everything is tracked on this device.
        </p>
      </div>

      {/* Stats strip */}
      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard icon={<Flame size={16} />} value={progress.streak} label="Current streak" tone="ember" />
        <StatCard icon={<Trophy size={16} />} value={progress.bestStreak} label="Best streak" tone="neutral" />
        <StatCard icon={<CalendarCheck size={16} />} value={progress.completedDays.length} label="Completed" tone="neutral" />
        <StatCard
          icon={<Trophy size={16} />}
          value={achievements.filter((a) => a.unlocked).length}
          label={`of ${achievements.length} achievements`}
          tone="magic"
        />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        {/* Active challenge */}
        <div className="space-y-5">
          <Card className="relative overflow-hidden p-6 sm:p-8">
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 85% 10%, rgba(221,85,42,0.10), transparent 45%), radial-gradient(circle at 8% 88%, rgba(139,92,246,0.10), transparent 45%)',
              }}
            />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="ember">Daily challenge</Badge>
                <Badge tone={completedToday ? 'jade' : 'neutral'}>
                  {completedToday ? 'Completed today' : 'Not yet today'}
                </Badge>
              </div>

              <h2 className="mt-4 font-display text-3xl leading-tight text-canvas-900 sm:text-4xl">
                &ldquo;{daily.prompt}&rdquo;
              </h2>
              <p className="mt-2 text-[14px] text-canvas-500">{daily.hint}</p>

              <div className="mt-5 flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-canvas-200 bg-white px-2.5 py-1 text-[12px] font-medium text-canvas-600">
                  <Timer size={13} />
                  {DIFFICULTY_META[daily.difficulty].minutes} min · {daily.difficulty}
                </span>
                <Button variant="primary" onClick={() => begin(daily)}>
                  <Play size={15} fill="currentColor" />
                  {completedToday ? 'Draw it again' : 'Start challenge'}
                </Button>
              </div>
            </div>
          </Card>

          {/* Active session */}
          {activeChallenge && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-ember-200 bg-ember-50/50 p-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <SectionLabel className="text-ember-600">In progress</SectionLabel>
                    <p className="mt-1.5 text-[15px] font-semibold text-canvas-900">
                      {activeChallenge.challenge.prompt}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular font-display text-4xl leading-none text-ember-700">
                      {formatMs(remaining)}
                    </p>
                    <p className="mt-1 text-[11px] text-canvas-500">of {formatMs(limitMs)} remaining</p>
                  </div>
                </div>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/70">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-ember-500 to-ember-400 transition-[width] duration-500"
                    style={{ width: `${limitMs ? (remaining / limitMs) * 100 : 0}%` }}
                  />
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="primary" size="sm" onClick={() => navigate('/studio')}>
                    <Play size={13} />
                    Keep drawing
                  </Button>
                  <Button variant="secondary" size="sm" onClick={finishNow}>
                    <Square size={13} />
                    Finish now
                  </Button>
                  <span className="inline-flex items-center gap-1.5 self-center text-[12px] text-canvas-500">
                    <Clock size={12} />
                    {formatMs(elapsed)} elapsed · {strokes.length} strokes
                  </span>
                </div>
              </Card>
            </motion.div>
          )}

          {finished && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
              <Card className="border-emerald-200 bg-emerald-50/60 p-5">
                <div className="flex items-start gap-3">
                  <Trophy size={18} className="mt-0.5 shrink-0 text-emerald-600" />
                  <div>
                    <p className="text-[14px] font-semibold text-emerald-900">Challenge complete</p>
                    <p className="mt-1 text-[13px] text-emerald-700">
                      &ldquo;{finished.prompt}&rdquo; is logged. Your streak is now {progress.streak} day
                      {progress.streak === 1 ? '' : 's'}.
                    </p>
                    <Button variant="secondary" size="sm" className="mt-3" onClick={() => navigate('/studio')}>
                      Save your drawing
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          )}

          {/* Random prompt generator */}
          <Card className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <SectionLabel>Random prompt</SectionLabel>
                <p className="mt-1.5 text-[14px] text-canvas-600">
                  Draw something from the collection — {CHALLENGES.length} prompts across{' '}
                  {CATEGORIES.length} categories.
                </p>
              </div>
              <Button variant="secondary" size="sm" onClick={shuffle}>
                <Dices size={14} />
                Shuffle
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {(['all', ...DIFFICULTIES] as const).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDifficulty(d)}
                  className={`rounded-lg px-3 py-1.5 text-[12px] font-medium transition-colors ${
                    difficulty === d
                      ? 'bg-canvas-900 text-canvas-50'
                      : 'bg-canvas-100 text-canvas-600 hover:bg-canvas-200'
                  }`}
                >
                  {d === 'all' ? 'All difficulties' : DIFFICULTY_META[d].label}
                </button>
              ))}
            </div>

            <div className="mt-4 rounded-xl border border-canvas-200 bg-canvas-50 p-5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="neutral">{current.category}</Badge>
                <Badge
                  tone={
                    current.difficulty === 'easy'
                      ? 'jade'
                      : current.difficulty === 'medium'
                        ? 'ember'
                        : 'magic'
                  }
                >
                  {current.difficulty}
                </Badge>
              </div>
              <h3 className="mt-3 font-display text-2xl text-canvas-900">{current.prompt}</h3>
              <p className="mt-1.5 flex items-center gap-1.5 text-[13px] text-canvas-500">
                <Lightbulb size={13} />
                {current.hint}
              </p>
              <Button variant="primary" className="mt-4" onClick={() => begin(current)}>
                <Play size={15} fill="currentColor" />
                Draw this
              </Button>
            </div>
          </Card>
        </div>

        {/* Achievements */}
        <Card className="h-fit p-6">
          <div className="flex items-center gap-2">
            <Trophy size={15} className="text-ember-600" />
            <SectionLabel>Achievements</SectionLabel>
          </div>
          <p className="mt-1.5 text-[13px] text-canvas-500">
            {achievements.filter((a) => a.unlocked).length} of {achievements.length} unlocked.
          </p>

          <div className="mt-4 space-y-2">
            {achievements.map((a) => {
              const Icon = getIcon(a.icon)
              const pct = (a.progress / a.target) * 100
              return (
                <div
                  key={a.id}
                  className={`flex items-start gap-3 rounded-xl border px-3 py-2.5 transition-colors ${
                    a.unlocked ? 'border-ember-200 bg-ember-50/60' : 'border-canvas-200 bg-white'
                  }`}
                >
                  <span
                    className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${
                      a.unlocked ? 'bg-ember-500 text-white' : 'bg-canvas-100 text-canvas-400'
                    }`}
                  >
                    <Icon size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-[13px] font-semibold text-canvas-900">{a.name}</p>
                      <span className="tabular shrink-0 text-[11px] text-canvas-500">
                        {a.progress}/{a.target}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-snug text-canvas-500">{a.description}</p>
                    {!a.unlocked && (
                      <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-canvas-200">
                        <div className="h-full rounded-full bg-canvas-400" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>
      </div>
    </div>
  )
}

function StatCard({
  icon,
  value,
  label,
  tone,
}: {
  icon: React.ReactNode
  value: number
  label: string
  tone: 'ember' | 'magic' | 'neutral'
}) {
  const tones = {
    ember: 'text-ember-600 bg-ember-50',
    magic: 'text-magic-600 bg-magic-50',
    neutral: 'text-canvas-500 bg-canvas-100',
  }
  return (
    <Card className="flex items-center gap-3 p-4">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${tones[tone]}`}>{icon}</span>
      <div className="min-w-0">
        <p className="tabular font-display text-2xl leading-none text-canvas-900">{value}</p>
        <p className="mt-1 truncate text-[11px] text-canvas-500">{label}</p>
      </div>
    </Card>
  )
}
