/**
 * GET  /api/usage — how many generations are left today.
 * POST /api/usage — take one generation; refused once the limit is reached.
 *
 * The counter is keyed by the caller's IP address and the current UTC day,
 * and it lives on the server, so it cannot be reset from the browser: clearing
 * site data, opening a private window or editing localStorage all leave the
 * count exactly where it was.
 *
 * This file is deliberately one module with no imports. Vercel runs /api
 * functions as ESM (the package is "type": "module"), where a relative import
 * has to name its extension — and a helper file that is not part of the
 * deployment does not fail at build time, it fails when the function is
 * invoked, which the caller sees as a bare 500. The same code serves the dev
 * server: vite.config.ts imports it from here.
 */

export const DEFAULT_LIMIT = 5

/** How the counter is kept. The production store is Upstash Redis. */
export type UsageStore = {
  /** How many times the key has been used today. */
  read(key: string): Promise<number>
  /**
   * Take one unit if the count is still below the limit.
   * Returns [allowed, used] and must be atomic.
   */
  consume(key: string, limit: number, ttlSeconds: number): Promise<[boolean, number]>
}

export type UsageEnv = Record<string, string | undefined>

/** The bits of a request this module needs — the Node and Edge shapes differ. */
export type UsageRequest = {
  method: string
  headers: unknown
}

export type UsageBody = {
  allowed: boolean
  used: number
  limit: number
  remaining: number
  /** ISO timestamp of the next reset. */
  resetAt: string
  /** Present when the request could not be served. */
  error?: string
  message?: string
}

export type UsageResult = {
  status: number
  body: UsageBody
}

/* ------------------------------------------------------------------ */
/* Configuration                                                       */
/* ------------------------------------------------------------------ */

/** DAILY_GENERATION_LIMIT overrides the default of 5. */
export function getLimit(env: UsageEnv): number {
  const raw = Number(env.DAILY_GENERATION_LIMIT)
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_LIMIT
}

/* ------------------------------------------------------------------ */
/* The caller                                                          */
/* ------------------------------------------------------------------ */

/**
 * The caller's address, as the platform sees it.
 *
 * `x-vercel-forwarded-for` and `x-real-ip` are set by the platform and
 * overwrite anything the browser sent, so they cannot be spoofed. Failing
 * those, the last entry of `x-forwarded-for` is the real address too — the
 * proxy appends it to whatever the caller sent.
 */
export function clientIp(request: UsageRequest): string {
  const direct = headerValue(request.headers, 'x-vercel-forwarded-for') ?? headerValue(request.headers, 'x-real-ip')
  if (direct) return firstAddress(direct)

  const forwarded = headerValue(request.headers, 'x-forwarded-for')
  if (forwarded) {
    const parts = forwarded.split(',').map((p) => p.trim()).filter(Boolean)
    if (parts.length) return parts[parts.length - 1]
  }
  return 'unknown'
}

/** Reads a header from either a Headers object or a plain header map. */
function headerValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') return null
  const bag = headers as { get?: (key: string) => string | null } & Record<string, unknown>
  if (typeof bag.get === 'function') {
    const value = bag.get(name)
    return typeof value === 'string' ? value : null
  }
  const value = bag[name] ?? bag[name.toLowerCase()]
  if (typeof value === 'string') return value
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0]
  return null
}

function firstAddress(value: string): string {
  return value.split(',')[0].trim()
}

/* ------------------------------------------------------------------ */
/* The day                                                             */
/* ------------------------------------------------------------------ */

/** The current UTC day, as YYYY-MM-DD. */
export function utcDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10)
}

/** The next UTC midnight, as an ISO timestamp. */
export function nextUtcMidnight(now: Date = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)).toISOString()
}

/** Seconds from now until the next UTC midnight — the counter's lifetime. */
export function secondsUntilNextUtcDay(now: Date = new Date()): number {
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1)
  return Math.max(60, Math.ceil((next - now.getTime()) / 1000))
}

/* ------------------------------------------------------------------ */
/* Stores                                                              */
/* ------------------------------------------------------------------ */

/**
 * Upstash Redis over its REST API — no SDK, so the project keeps its promise
 * of no extra runtime dependencies. Vercel's Marketplace lists it as
 * "Vercel KV" and hands out KV_REST_API_URL and KV_REST_API_TOKEN.
 */
export function createUpstashStore(env: UsageEnv): UsageStore | null {
  const url = env.KV_REST_API_URL
  const token = env.KV_REST_API_TOKEN
  if (!url || !token) return null

  const endpoint: string = url
  const bearer: string = token

  async function command(args: (string | number)[]): Promise<unknown> {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bearer}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
    })
    if (!res.ok) throw new Error(`The usage store answered ${res.status}`)
    const json = (await res.json()) as { result?: unknown }
    return json.result
  }

  return {
    async read(key) {
      const value = await command(['GET', key])
      const count = Number(value ?? 0)
      return Number.isFinite(count) ? count : 0
    },

    async consume(key, limit, ttlSeconds) {
      // One Lua script, so "is there room left?" and "take one" cannot be
      // interleaved by a second request.
      const result = await command([
        'EVAL',
        CONSUME_SCRIPT,
        '1',
        key,
        String(limit),
        String(ttlSeconds),
      ])
      const pair = Array.isArray(result) ? result : []
      return [Number(pair[0]) === 1, Number(pair[1] ?? 0)]
    },
  }
}

/**
 * The same script in Lua. Reads the count, refuses once the limit is
 * reached, and otherwise takes one unit and gives the key a lifetime that
 * ends at the next UTC midnight.
 */
const CONSUME_SCRIPT = `
local limit = tonumber(ARGV[1])
local ttl = tonumber(ARGV[2])
local current = tonumber(redis.call('GET', KEYS[1]) or '0')
if current >= limit then
  return {0, current}
end
local count = redis.call('INCR', KEYS[1])
redis.call('EXPIRE', KEYS[1], ttl)
return {1, count}
`

/**
 * An in-memory store for `npm run dev`, so the local server answers the same
 * endpoints with the same JSON as the deployed one.
 */
export function createMemoryStore(): UsageStore {
  const counts = new Map<string, number>()
  return {
    async read(key) {
      return counts.get(key) ?? 0
    },
    async consume(key, limit) {
      const current = counts.get(key) ?? 0
      if (current >= limit) return [false, current]
      const count = current + 1
      counts.set(key, count)
      return [true, count]
    },
  }
}

/* ------------------------------------------------------------------ */
/* The endpoint                                                        */
/* ------------------------------------------------------------------ */

/**
 * GET  /api/usage — how many generations are left today. Changes nothing.
 * POST /api/usage — take one generation. Refused once the limit is reached.
 */
export async function handleUsage(
  request: UsageRequest,
  env: UsageEnv,
  store: UsageStore | null,
  now: Date = new Date(),
): Promise<UsageResult> {
  const limit = getLimit(env)
  const resetAt = nextUtcMidnight(now)

  if (!store) {
    return {
      status: 503,
      body: {
        allowed: false,
        used: 0,
        limit,
        remaining: 0,
        resetAt,
        error: 'not_configured',
        message:
          'The daily limit service is not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN on the server.',
      },
    }
  }

  const key = `doodlevelse:gen:${utcDay(now)}:${clientIp(request)}`

  try {
    if (request.method.toUpperCase() === 'POST') {
      const [allowed, used] = await store.consume(key, limit, secondsUntilNextUtcDay(now))
      return {
        status: 200,
        body: { allowed, used, limit, remaining: Math.max(0, limit - used), resetAt },
      }
    }

    const used = await store.read(key)
    return {
      status: 200,
      body: { allowed: used < limit, used, limit, remaining: Math.max(0, limit - used), resetAt },
    }
  } catch {
    return {
      status: 502,
      body: {
        allowed: false,
        used: 0,
        limit,
        remaining: 0,
        resetAt,
        error: 'store_unavailable',
        message: 'The usage counter could not be reached, so the request was refused.',
      },
    }
  }
}

/* ------------------------------------------------------------------ */
/* The Vercel function                                                 */
/* ------------------------------------------------------------------ */

/** The parts of Vercel's response object this handler uses. */
type UsageResponse = {
  status(code: number): UsageResponse
  json(body: unknown): void
  setHeader?(name: string, value: string): void
}

export default async function handler(request: UsageRequest, response: UsageResponse) {
  try {
    const store = createUpstashStore(process.env)
    const { status, body } = await handleUsage(request, process.env, store)
    respond(response, status, body)
  } catch {
    // A crash must still answer with JSON the studio understands: it reads
    // anything that is not a 200 as "the limit could not be checked" and
    // refuses to generate, which is the safe answer.
    respond(response, 502, {
      allowed: false,
      used: 0,
      limit: getLimit(process.env),
      remaining: 0,
      resetAt: nextUtcMidnight(),
      error: 'unexpected_error',
      message: 'The usage counter could not be reached, so the request was refused.',
    })
  }
}

function respond(response: UsageResponse, status: number, body: UsageBody) {
  try {
    response.setHeader?.('Cache-Control', 'no-store')
    response.setHeader?.('Content-Type', 'application/json')
  } catch {
    // Headers are a nicety; the body is what matters.
  }
  response.status(status).json(body)
}
