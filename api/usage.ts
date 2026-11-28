/**
 * GET  /api/usage — how many generations are left today.
 * POST /api/usage — take one generation; refused once the limit is reached.
 *
 * The counter is keyed by the caller's IP address and the current UTC day,
 * and it lives on the server, so it cannot be reset from the browser.
 */

import { createUpstashStore, handleUsage, type UsageRequest } from './_usage-core'

/** The parts of Vercel's response object this handler uses. */
type UsageResponse = {
  status(code: number): UsageResponse
  json(body: unknown): void
  setHeader(name: string, value: string): void
}

export default async function handler(request: UsageRequest, response: UsageResponse) {
  const store = createUpstashStore(process.env)
  const { status, body } = await handleUsage(request, process.env, store)

  response.setHeader('Cache-Control', 'no-store')
  response.status(status).json(body)
}
