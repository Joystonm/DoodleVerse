/**
 * Deterministic pseudo-random helpers.
 *
 * Every procedural texture and brush simulation uses a seeded RNG so that a
 * drawing replays identically after undo/redo or a canvas resize.
 */

/** mulberry32 — small, fast, good enough distribution for visuals. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Stable string → 32-bit hash, for deriving seeds from ids. */
export function hashString(str: string): number {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Random float in [min, max). */
export function rand(rng: () => number, min: number, max: number): number {
  return min + rng() * (max - min)
}

/** Random integer in [min, max]. */
export function randInt(rng: () => number, min: number, max: number): number {
  return Math.floor(min + rng() * (max - min + 1))
}

/** Random element of an array. */
export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length) % arr.length]
}
