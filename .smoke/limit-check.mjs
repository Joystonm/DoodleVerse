// Checks the daily generation limit:
//
//   · GET  /api/usage reports how many are left and spends nothing;
//   · POST /api/usage spends exactly one generation;
//   · the sixth request is refused once the day's allowance is gone;
//   · the counter is keyed by the caller, so it lives on the server.
//
//   node .smoke/limit-check.mjs

const BASE = process.env.BASE_URL || 'http://localhost:5173'
const LIMIT = Number(process.env.DAILY_GENERATION_LIMIT || 5)

const problems = []
const notes = []

async function call(method) {
  const res = await fetch(`${BASE}/api/usage`, { method, headers: { Accept: 'application/json' } })
  const body = await res.json().catch(() => null)
  return { status: res.status, body }
}

/* ---- the endpoint exists and answers ---- */

const first = await call('GET')
notes.push(`GET  → ${JSON.stringify(first.body)}`)

if (first.status !== 200) {
  problems.push(`GET /api/usage answered ${first.status}, expected 200`)
} else if (typeof first.body.limit !== 'number') {
  problems.push('GET /api/usage did not report a limit')
}

/* ---- spending generations ---- */

const spent = []
for (let i = 0; i < LIMIT; i++) {
  const res = await call('POST')
  spent.push(res.body)
}

notes.push(`POST × ${LIMIT} → ${JSON.stringify(spent.map((b) => b.used))}`)

for (const [i, body] of spent.entries()) {
  if (body.allowed !== true) problems.push(`generation ${i + 1} was refused while the allowance was left`)
  if (body.used !== i + 1) problems.push(`generation ${i + 1} reported used=${body.used}`)
}

/* ---- the allowance runs out ---- */

const over = await call('POST')
notes.push(`POST beyond the limit → ${JSON.stringify(over.body)}`)

if (over.body.allowed !== false) problems.push('the request past the limit was still allowed')
if (over.body.used !== LIMIT) problems.push(`a refused request moved the count to ${over.body.used}`)
if (over.body.remaining !== 0) problems.push(`a refused request reported ${over.body.remaining} remaining`)

/* ---- the counter is not spent by reading it ---- */

const after = await call('GET')
notes.push(`GET after → ${JSON.stringify(after.body)}`)
if (after.body.used !== LIMIT) problems.push(`reading the counter changed it to ${after.body.used}`)
if (after.body.allowed !== false) problems.push('a spent allowance still reads as allowed')

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
  console.log('\nLimit checks failed.')
  process.exit(1)
}
console.log('\nLimit checks passed.')
process.exit(0)
