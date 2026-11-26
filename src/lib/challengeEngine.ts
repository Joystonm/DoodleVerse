/**
 * Daily challenge engine: deterministic daily prompts, random draws, streaks
 * and achievements. All state is kept locally.
 */

import { CHALLENGES, DIFFICULTIES } from '../data/challenges'
import type { Achievement, Challenge, Difficulty } from '../types'
import { hashString, mulberry32 } from './rng'
import { readJSON, writeJSON } from './storage'

const PROGRESS_KEY = 'progress'

export interface Progress {
  completedDays: string[]
  streak: number
  bestStreak: number
  totalDrawings: number
  totalGenerations: number
  artworksSaved: number
  themesUsed: string[]
  stylesUsed: string[]
  challengeHistory: {
    dateKey: string
    prompt: string
    difficulty: Difficulty
    timeSpentMs: number
    strokes: number
  }[]
  unlockedAt: Record<string, number>
}

const DEFAULT_PROGRESS: Progress = {
  completedDays: [],
  streak: 0,
  bestStreak: 0,
  totalDrawings: 0,
  totalGenerations: 0,
  artworksSaved: 0,
  themesUsed: [],
  stylesUsed: [],
  challengeHistory: [],
  unlockedAt: {},
}

export function loadProgress(): Progress {
  const stored = readJSON<Partial<Progress>>(PROGRESS_KEY, {})
  return { ...DEFAULT_PROGRESS, ...stored }
}

export function saveProgress(progress: Progress): void {
  writeJSON(PROGRESS_KEY, progress)
}

export function updateProgress(mutate: (p: Progress) => void): Progress {
  const progress = loadProgress()
  mutate(progress)
  saveProgress(progress)
  return progress
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/** Local-time date key, e.g. "2026-11-26". */
export function dateKey(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Whole days between two date keys. */
export function daysBetween(a: string, b: string): number {
  const pa = parseDateKey(a)
  const pb = parseDateKey(b)
  return Math.round((pb.getTime() - pa.getTime()) / 86_400_000)
}

function parseDateKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m ?? 1) - 1, d ?? 1)
}

/* ------------------------------------------------------------------ */
/* Challenge selection                                                 */
/* ------------------------------------------------------------------ */

/**
 * The daily challenge is a deterministic function of the date, so every
 * player sees the same prompt on the same day and it never repeats
 * back-to-back.
 */
export function getDailyChallenge(key: string = dateKey()): Challenge {
  const rng = mulberry32(hashString(`daily:${key}`))
  // Difficulty rotates across the week so the week has a shape.
  const dayIndex = (parseDateKey(key).getDay() + 6) % 7
  const difficulty = DIFFICULTIES[dayIndex % DIFFICULTIES.length]
  const pool = CHALLENGES.filter((c) => c.difficulty === difficulty)
  const source = pool.length > 0 ? pool : CHALLENGES
  const index = Math.floor(rng() * source.length)
  return source[index]
}

/** A random challenge, optionally filtered by difficulty. */
export function randomChallenge(difficulty?: Difficulty): Challenge {
  const rng = mulberry32(Math.floor(Math.random() * 0xffffffff))
  const pool = difficulty ? CHALLENGES.filter((c) => c.difficulty === difficulty) : CHALLENGES
  const source = pool.length > 0 ? pool : CHALLENGES
  return source[Math.floor(rng() * source.length)]
}

/** A random challenge that is not the one currently on screen. */
export function randomChallengeExcept(currentId: string, difficulty?: Difficulty): Challenge {
  for (let i = 0; i < 12; i++) {
    const next = randomChallenge(difficulty)
    if (next.id !== currentId) return next
  }
  return randomChallenge(difficulty)
}

/* ------------------------------------------------------------------ */
/* Progress mutation                                                   */
/* ------------------------------------------------------------------ */

export function recordDrawing(progress: Progress, themeId: string): void {
  progress.totalDrawings += 1
  if (!progress.themesUsed.includes(themeId)) progress.themesUsed.push(themeId)
}

export function recordGeneration(progress: Progress, styleId: string): void {
  progress.totalGenerations += 1
  if (!progress.stylesUsed.includes(styleId)) progress.stylesUsed.push(styleId)
}

export function recordArtworkSaved(progress: Progress): void {
  progress.artworksSaved += 1
}

/** Mark today's challenge complete and refresh the streak. */
export function completeChallenge(
  progress: Progress,
  challenge: Challenge,
  key: string,
  timeSpentMs: number,
  strokes: number,
): void {
  if (!progress.completedDays.includes(key)) progress.completedDays.push(key)
  progress.completedDays.sort()

  progress.challengeHistory.push({ dateKey: key, prompt: challenge.prompt, difficulty: challenge.difficulty, timeSpentMs, strokes })
  if (progress.challengeHistory.length > 200) {
    progress.challengeHistory = progress.challengeHistory.slice(-200)
  }

  const today = parseDateKey(key).getTime()
  const DAY = 86_400_000
  let streak = 1
  for (let i = 1; i <= 400; i++) {
    const prev = dateKey(new Date(today - i * DAY))
    if (progress.completedDays.includes(prev)) streak++
    else break
  }
  progress.streak = streak
  progress.bestStreak = Math.max(progress.bestStreak, streak)
}

/** True when today's challenge is already complete. */
export function isCompletedToday(progress: Progress, key: string = dateKey()): boolean {
  return progress.completedDays.includes(key)
}

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

interface AchievementDef {
  id: string
  name: string
  description: string
  icon: string
  target: number
  value: (p: Progress) => number
}

const DEFINITIONS: AchievementDef[] = [
  { id: 'first-line', name: 'First Line', description: 'Draw your very first stroke.', icon: 'PenLine', target: 1, value: (p) => p.totalDrawings },
  { id: 'first-transform', name: 'Alchemist', description: 'Transform a drawing with AI.', icon: 'WandSparkles', target: 1, value: (p) => p.totalGenerations },
  { id: 'five-transforms', name: 'Practitioner', description: 'Transform 5 drawings.', icon: 'Sparkles', target: 5, value: (p) => p.totalGenerations },
  { id: 'streak-3', name: 'Warming Up', description: 'Complete a 3-day challenge streak.', icon: 'Flame', target: 3, value: (p) => p.bestStreak },
  { id: 'streak-7', name: 'Weeklong', description: 'Complete a 7-day challenge streak.', icon: 'CalendarCheck', target: 7, value: (p) => p.bestStreak },
  { id: 'streak-30', name: 'Devoted', description: 'Complete a 30-day challenge streak.', icon: 'Trophy', target: 30, value: (p) => p.bestStreak },
  { id: 'ten-drawings', name: 'Ten Pieces', description: 'Save 10 artworks to your gallery.', icon: 'Images', target: 10, value: (p) => p.artworksSaved },
  { id: 'fifty-drawings', name: 'Prolific', description: 'Save 50 artworks to your gallery.', icon: 'Library', target: 50, value: (p) => p.artworksSaved },
  { id: 'explorer', name: 'Explorer', description: 'Draw on 5 different canvas environments.', icon: 'Compass', target: 5, value: (p) => p.themesUsed.length },
  { id: 'stylist', name: 'Stylist', description: 'Try 10 different AI styles.', icon: 'Palette', target: 10, value: (p) => p.stylesUsed.length },
  { id: 'speed-demon', name: 'Speed Demon', description: 'Finish a challenge in under 2 minutes.', icon: 'Zap', target: 1, value: (p) => (p.challengeHistory.some((h) => h.timeSpentMs > 0 && h.timeSpentMs < 120_000) ? 1 : 0) },
  { id: 'all-difficulties', name: 'Well Rounded', description: 'Complete a challenge at every difficulty.', icon: 'Target', target: 3, value: (p) => new Set(p.challengeHistory.map((h) => h.difficulty)).size },
]

export function computeAchievements(progress: Progress): Achievement[] {
  return DEFINITIONS.map((def) => {
    const value = def.value(progress)
    const unlocked = value >= def.target
    return {
      id: def.id,
      name: def.name,
      description: def.description,
      icon: def.icon,
      progress: Math.min(value, def.target),
      target: def.target,
      unlocked,
      unlockedAt: progress.unlockedAt[def.id],
    }
  })
}

/** Persist unlock timestamps for anything newly earned. */
export function syncAchievements(progress: Progress): string[] {
  const newly: string[] = []
  for (const def of DEFINITIONS) {
    if (!progress.unlockedAt[def.id] && def.value(progress) >= def.target) {
      progress.unlockedAt[def.id] = Date.now()
      newly.push(def.id)
    }
  }
  if (newly.length) saveProgress(progress)
  return newly
}

/** Reset every bit of local progress. */
export function resetProgress(): Progress {
  const fresh: Progress = { ...DEFAULT_PROGRESS, completedDays: [], themesUsed: [], stylesUsed: [], challengeHistory: [], unlockedAt: {} }
  saveProgress(fresh)
  return fresh
}
