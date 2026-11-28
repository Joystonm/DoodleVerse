/**
 * The daily generation limit, from the browser's side.
 *
 * The count lives on the server and is keyed by the visitor's IP address, so
 * the browser cannot raise its own allowance: clearing site data, opening a
 * private window or editing localStorage all leave the count where it is.
 */

export type UsageState = {
  /** How many generations are allowed per day. */
  limit: number
  /** How many have been used today. */
  used: number
  remaining: number
  /** False once the day's allowance is gone. */
  allowed: boolean
  /** ISO timestamp of the next reset. */
  resetAt: string
}

const ENDPOINT = '/api/usage'

/**
 * Asks the server about the day's allowance.
 *
 * GET reads the count without spending anything; POST spends one generation.
 * Returns null when the service could not be reached — the caller must then
 * refuse to generate, because a limit that can be bypassed by being offline
 * is not a limit.
 */
async function call(method: 'GET' | 'POST'): Promise<UsageState | null> {
  try {
    const res = await fetch(ENDPOINT, {
      method,
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    })
    if (!res.ok) return null

    const json = (await res.json()) as Partial<UsageState>
    if (typeof json.limit !== 'number' || typeof json.used !== 'number') return null

    const limit = json.limit
    const used = json.used
    return {
      limit,
      used,
      remaining: typeof json.remaining === 'number' ? json.remaining : Math.max(0, limit - used),
      allowed: Boolean(json.allowed),
      resetAt: typeof json.resetAt === 'string' ? json.resetAt : '',
    }
  } catch {
    return null
  }
}

/** How many generations are left today, without spending one. */
export function fetchUsage(): Promise<UsageState | null> {
  return call('GET')
}

/** Spends one generation. `allowed` is false once the day's allowance is gone. */
export function consumeUsage(): Promise<UsageState | null> {
  return call('POST')
}

/** The reset time, in the visitor's own timezone. */
export function resetLabel(usage: UsageState): string {
  if (!usage.resetAt) return 'tomorrow'
  const date = new Date(usage.resetAt)
  if (Number.isNaN(date.getTime())) return 'tomorrow'
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

/** The message shown when the day's allowance is gone. */
export function limitMessage(usage: UsageState): string {
  return `This site allows ${usage.limit} generations a day and all ${usage.used} of them have been used. It resets at ${resetLabel(usage)}.`
}
