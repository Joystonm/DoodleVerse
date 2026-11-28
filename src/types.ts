/**
 * Shared domain types for DoodleVerse.
 */

export type ThemeId =
  | 'parchment'
  | 'cartoon'
  | 'watercolor'
  | 'newspaper'
  | 'pixel'
  | 'blueprint'
  | 'digital'
  | 'chalkboard'
  | 'comic'
  | 'whiteboard'

export type ToolId =
  | 'pencil'
  | 'pen'
  | 'marker'
  | 'brush'
  | 'spray'
  | 'watercolor'
  | 'chalk'
  | 'pixel'
  | 'eraser'
  | 'line'
  | 'rect'
  | 'circle'

export type AiStyleId =
  | 'cartoon3d'
  | 'anime'
  | 'fantasy'
  | 'watercolorPainting'
  | 'oilPainting'
  | 'cyberpunk'
  | 'pixelArt'
  | 'photorealistic'
  | 'comicBook'
  | 'clay'
  | 'paperCut'
  | 'lowPoly'
  | 'vintage'
  | 'pencilSketch'
  | 'storybook'
  | 'retro80s'
  | 'gothic'
  | 'isometric'
  | 'surreal'
  | 'cinematic'

export type Difficulty = 'easy' | 'medium' | 'hard'

export interface Point {
  /** Normalised 0..1 across the canvas width. */
  x: number
  /** Normalised 0..1 across the canvas height. */
  y: number
  /** Normalised pressure 0..1 (defaults to 0.5 for mouse). */
  p: number
}

export interface Stroke {
  id: string
  tool: ToolId
  color: string
  /** Brush size in canvas units, expressed relative to a 1000px-wide canvas. */
  size: number
  opacity: number
  points: Point[]
  /** Deterministic seed so procedural brushes replay identically. */
  seed: number
  /** Set for the shape tools (line / rect / circle). */
  shape?: 'line' | 'rect' | 'circle'
}

export interface ThemeOption {
  id: string
  label: string
  values: { value: string; label: string }[]
  defaultValue: string
}

export interface CanvasTheme {
  id: ThemeId
  name: string
  tagline: string
  description: string
  /** Surface family — drives how the studio chrome tints around the canvas. */
  family: 'paper' | 'digital' | 'board'
  /** Light or dark surface — drives studio chrome contrast. */
  tone: 'light' | 'dark'
  /** Suggested colour palette for this surface. */
  palette: string[]
  defaultColor: string
  /** Brushes that feel native to this surface. */
  suggestedTools: ToolId[]
  options: ThemeOption[]
  /** Procedural texture generator, shared between previews and the studio. */
  render: (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    opts: { options: Record<string, string>; seed: number },
  ) => void
}

export interface AiStyle {
  id: AiStyleId
  name: string
  short: string
  description: string
  /** Two hex stops used for the preview card gradient. */
  gradient: [string, string]
  /** Lucide icon name rendered in the preview card. */
  icon: string
  /** The style instruction block sent to the image API. */
  prompt: string
}

export interface Challenge {
  id: string
  prompt: string
  difficulty: Difficulty
  category: string
  hint: string
}

export interface ChallengeResult {
  challenge: Challenge
  dateKey: string
  completed: boolean
  timeSpentMs: number
  strokes: number
}

export interface Achievement {
  id: string
  name: string
  description: string
  icon: string
  /** Progress toward unlocking. */
  progress: number
  target: number
  unlocked: boolean
  unlockedAt?: number
}

export interface GameProgress {
  /** ISO date (yyyy-mm-dd) → completed. */
  completedDays: string[]
  streak: number
  bestStreak: number
  totalDrawings: number
  totalGenerations: number
  achievements: Record<string, number | undefined>
  unlockedAt: Record<string, number>
  lastChallengeDate?: string
}

export interface StoredArtwork {
  id: string
  title: string
  createdAt: number
  themeId: ThemeId
  themeName: string
  styleId: AiStyleId
  styleName: string
  /** PNG of the drawing layer only (transparent). */
  drawingBlob: Blob
  /** PNG of the composited artwork (theme + drawing) — the piece as it looked. */
  compositeBlob: Blob
  /** PNG of the composited artwork (theme + drawing). */
  artworkBlobs: Blob[]
  /**
   * The original vector strokes, kept so a saved artwork can be reopened in
   * the studio and re-rendered in another style without flattening it.
   */
  strokes: Stroke[]
  /** Index of the artwork the user marked as their favourite, if any. */
  favoriteIndex: number | null
  challenge?: {
    prompt: string
    difficulty: Difficulty
    dateKey: string
  }
  /** True when the drawing layer was produced in a challenge session. */
  fromChallenge: boolean
}

export interface GeneratedImage {
  /** Base64 payload (no data-uri prefix) or a remote URL. */
  b64?: string
  url?: string
  revisedPrompt?: string
  size?: string
  error?: { code: string; message: string }
}

export interface GenerationResult {
  images: GeneratedImage[]
  requestId?: string
  usage?: {
    generatedImages?: number
    totalTokens?: number
  }
  provider: 'h3' | 'image01'
  prompt: string
}

/**
 * The real steps of a generation, in order. The transform overlay shows this
 * so the wait reflects what is actually happening rather than a guess.
 */
export type GenerationPhase = 'capture' | 'reference' | 'transform' | 'finish'
