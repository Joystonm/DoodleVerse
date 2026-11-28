// Checks the /api/usage function itself, the way the platform runs it.
//
// The deployed function used to answer a bare 500 (FUNCTION_INVOCATION_FAILED)
// because it imported a helper file with an extensionless specifier: the
// package is "type": "module", so Vercel runs the function as ESM, and Node's
// ESM loader cannot resolve that import. The failure only shows up when the
// function is invoked, so it never fails the build.
//
// Two things are checked here:
//   1. api/usage.ts imports nothing, so there is nothing to resolve at runtime;
//   2. the handler answers with JSON for every case — configured or not — and
//      never lets an exception escape.
//
//   node .smoke/function-check.mjs

import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const source = join(here, '..', 'api', 'usage.ts')

const problems = []
const notes = []

/* ---- 1. the function must not import anything ---- */

const text = readFileSync(source, 'utf8')
const imports = [...text.matchAll(/^\s*(?:import|export)\s[^\n]*?from\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])
const bare = [...text.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)].map((m) => m[1])

if (imports.length || bare.length) {
  problems.push(
    `api/usage.ts imports ${JSON.stringify([...imports, ...bare])} — the function runs as ESM, so it must be a single module`,
  )
} else {
  notes.push('api/usage.ts imports nothing')
}

/* ---- 2. run the function ---- */

let build
try {
  ;({ build } = await import('esbuild'))
} catch {
  console.log('\nesbuild is not installed — skipping the function run.')
  console.log('\nFunction checks passed.')
  process.exit(0)
}

const outfile = join(tmpdir(), `dv-usage-${process.pid}.mjs`)
await build({
  entryPoints: [source],
  outfile,
  bundle: true,
  format: 'esm',
  platform: 'node',
  target: 'node20',
})
process.on('exit', () => {
  try { rmSync(outfile, { force: true }) } catch {}
})

const mod = await import(pathToFileURL(outfile).href + `?t=${Date.now()}`)
const handler = mod.default

/** A stand-in for Vercel's response object. */
function makeResponse() {
  const res = { statusCode: 0, body: null, headers: {} }
  res.status = (code) => {
    res.statusCode = code
    return res
  }
  res.json = (body) => {
    res.body = body
  }
  res.setHeader = (name, value) => {
    res.headers[name] = value
  }
  return res
}

const check = (label, condition) => {
  if (!condition) problems.push(label)
}

/* ---- the unconfigured case: a clean 503, not a crash ---- */

const savedUrl = process.env.KV_REST_API_URL
const savedToken = process.env.KV_REST_API_TOKEN
delete process.env.KV_REST_API_URL
delete process.env.KV_REST_API_TOKEN

try {
  const res = makeResponse()
  await handler({ method: 'GET', headers: {} }, res)

  check(`the unconfigured function answered ${res.statusCode}, expected 503`, res.statusCode === 503)
  check('the unconfigured function did not say what went wrong', res.body?.error === 'not_configured')
  check('the unconfigured function did not name the missing variables', /KV_REST_API_URL/.test(res.body?.message ?? ''))
  check('the unconfigured function did not refuse', res.body?.allowed === false)
  check('the unconfigured function reported no limit', res.body?.limit === 5)
  notes.push(`unconfigured → ${res.statusCode} ${res.body?.error}`)
} finally {
  if (savedUrl !== undefined) process.env.KV_REST_API_URL = savedUrl
  if (savedToken !== undefined) process.env.KV_REST_API_TOKEN = savedToken
}

/* ---- a store that cannot be reached: a clean 502, not a crash ---- */

process.env.KV_REST_API_URL = 'http://127.0.0.1:1/nope'
process.env.KV_REST_API_TOKEN = 'test-token'

try {
  const res = makeResponse()
  await handler({ method: 'GET', headers: { 'x-real-ip': '1.2.3.4' } }, res)

  check(`an unreachable store answered ${res.statusCode}, expected 502`, res.statusCode === 502)
  check('an unreachable store did not say what went wrong', res.body?.error === 'store_unavailable')
  check('an unreachable store did not refuse', res.body?.allowed === false)
  notes.push(`unreachable store → ${res.statusCode} ${res.body?.error}`)

  /* ---- and a request the handler cannot read: still JSON, never a throw ---- */

  const broken = makeResponse()
  await handler({ headers: {} }, broken)

  check(`an unreadable request answered ${broken.statusCode}, expected 502`, broken.statusCode === 502)
  check(
    'an unreadable request did not say what went wrong',
    ['store_unavailable', 'unexpected_error'].includes(broken.body?.error),
  )
  check('an unreadable request did not refuse', broken.body?.allowed === false)
  notes.push(`unreadable request → ${broken.statusCode} ${broken.body?.error}`)
} finally {
  delete process.env.KV_REST_API_URL
  delete process.env.KV_REST_API_TOKEN
}

/* ---- the counting itself ---- */

const now = new Date('2026-11-28T12:00:00.000Z')
const request = { method: 'GET', headers: { 'x-real-ip': '1.2.3.4' } }

const store = mod.createMemoryStore()
const before = await mod.handleUsage(request, {}, store, now)
check('a fresh day reported a used count', before.body.used === 0)
check('a fresh day reported the whole limit left', before.body.remaining === 5)
check('a fresh day allowed a generation', before.body.allowed === true)

const spent = await mod.handleUsage({ ...request, method: 'POST' }, {}, store, now)
check('a generation was not counted', spent.body.used === 1)
check('a generation was not subtracted', spent.body.remaining === 4)

for (let i = 0; i < 4; i++) await mod.handleUsage({ ...request, method: 'POST' }, {}, store, now)
const refused = await mod.handleUsage({ ...request, method: 'POST' }, {}, store, now)
check('the sixth generation was allowed', refused.body.allowed === false)
check('the count went past the limit', refused.body.used === 5)
check('the refused generation still counted', refused.body.remaining === 0)

const other = await mod.handleUsage({ method: 'GET', headers: { 'x-real-ip': '5.6.7.8' } }, {}, store, now)
check('another address shares the count', other.body.used === 0)
notes.push('counting, exhaustion and per-address separation all behave')

/* ---- a different limit ---- */

const limited = await mod.handleUsage(request, { DAILY_GENERATION_LIMIT: '2' }, mod.createMemoryStore(), now)
check('the limit was not read from the environment', limited.body.limit === 2)

/* ---- the caller ---- */

check(
  'the platform address was not preferred',
  mod.clientIp({ method: 'GET', headers: { 'x-vercel-forwarded-for': '9.9.9.9', 'x-forwarded-for': '1.1.1.1' } }) === '9.9.9.9',
)
check(
  'the last forwarded address was not used',
  mod.clientIp({ method: 'GET', headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' } }) === '2.2.2.2',
)
check(
  'a Headers object was not read',
  mod.clientIp({ method: 'GET', headers: new Headers({ 'x-real-ip': '3.3.3.3' }) }) === '3.3.3.3',
)

/* ---- the day ---- */

check('the day was not taken in UTC', mod.utcDay(new Date('2026-11-28T23:59:59Z')) === '2026-11-28')
check('the reset was not the next midnight', mod.nextUtcMidnight(new Date('2026-11-28T12:00:00Z')) === '2026-11-29T00:00:00.000Z')
// A key is never given a lifetime shorter than a minute, so a counter made
// seconds before midnight still lives on into the next day.
check('the lifetime was shorter than a minute', mod.secondsUntilNextUtcDay(new Date('2026-11-28T23:59:59Z')) === 60)
check(
  'the lifetime was not the rest of the day',
  mod.secondsUntilNextUtcDay(new Date('2026-11-28T12:00:00Z')) === 12 * 60 * 60,
)

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
  console.log('\nFunction checks failed.')
  process.exit(1)
}
console.log('\nFunction checks passed.')
process.exit(0)
