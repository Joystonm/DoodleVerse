// Checks that the daily limit reaches the interface.
//
// The script asks the server what the allowance is and then checks that the
// pages agree with it:
//
//   · the studio and the result page say how many generations are left today;
//   · the Magic Transform, Regenerate and random-styles buttons are disabled
//     once the allowance is gone, and enabled while it lasts.
//
// A stroke is drawn first, because the result page's buttons are only enabled
// when there is something to regenerate from.
//
// Run it while the allowance is left and again once .smoke/limit-check.mjs
// has spent it — both states are checked.
//
//   node .smoke/limit-ui-check.mjs

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = Number(process.env.PORT || 9351)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const problems = []
const notes = []

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-limit-ui-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
)
process.on('exit', () => {
  try { chrome.kill() } catch {}
  try { rmSync(userDataDir, { recursive: true, force: true }) } catch {}
})

async function browserWs() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      const json = await res.json()
      if (json.webSocketDebuggerUrl) return json.webSocketDebuggerUrl
    } catch {}
    await sleep(250)
  }
  throw new Error('no debugging endpoint')
}

const ws = new WebSocket(await browserWs())
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true })
  ws.addEventListener('error', rej, { once: true })
})

let seq = 0
const pending = new Map()
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.id != null && pending.has(msg.id)) {
    const p = pending.get(msg.id)
    pending.delete(msg.id)
    msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
  }
})
const send = (method, params = {}, sessionId) => {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params, sessionId }))
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject })
    setTimeout(() => {
      if (pending.has(id)) {
        pending.delete(id)
        reject(new Error('timeout: ' + method))
      }
    }, 30000)
  })
}

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)

async function evaluate(expression) {
  const { result, exceptionDetails } = await send(
    'Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  )
  if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails).slice(0, 300))
  return result.value
}

async function visit(path) {
  await send('Page.navigate', { url: BASE + path }, sessionId)
  await sleep(2500)
}

/* ---- what does the server say? ---- */

const allowance = await fetch(`${BASE}/api/usage`, { headers: { Accept: 'application/json' } })
  .then((r) => r.json())
  .catch(() => null)

if (!allowance || typeof allowance.allowed !== 'boolean') {
  console.log('The usage endpoint did not answer — start the dev server first.')
  process.exit(1)
}

const expectAllowed = allowance.allowed === true
notes.push(
  `server → allowed=${allowance.allowed}, used=${allowance.used}, limit=${allowance.limit}, remaining=${allowance.remaining}`,
)

/* ---- the studio ---- */

await visit('/studio')

// Draw a stroke, so the result page has something to regenerate from.
const box = JSON.parse(
  await evaluate(`(() => {
    const c = [...document.querySelectorAll('canvas')].find((el) => el.style.cursor === 'none')
    if (!c) return JSON.stringify({ error: 'no ink canvas' })
    const r = c.getBoundingClientRect()
    return JSON.stringify({ x: r.x, y: r.y, w: r.width, h: r.height })
  })()`),
)

if (box.error) {
  problems.push('the studio has no ink canvas to draw on')
} else {
  const points = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    points.push({
      x: box.x + box.w * (0.3 + 0.4 * t),
      y: box.y + box.h * (0.55 - 0.2 * Math.sin(t * 6)),
    })
  }
  await send(
    'Input.dispatchMouseEvent',
    { type: 'mousePressed', x: points[0].x, y: points[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' },
    sessionId,
  )
  for (const p of points.slice(1)) {
    await send(
      'Input.dispatchMouseEvent',
      { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1, pointerType: 'mouse' },
      sessionId,
    )
  }
  await send(
    'Input.dispatchMouseEvent',
    { type: 'mouseReleased', x: points.at(-1).x, y: points.at(-1).y, button: 'left', buttons: 0, pointerType: 'mouse' },
    sessionId,
  )
  await sleep(800)
}

const studio = JSON.parse(
  await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('button')]
    const magic = buttons.find((b) => /Magic Transform/.test(b.textContent || ''))
    const text = document.body.innerText
    const left = text.match(/(\\d+) of (\\d+) left today/)
    const strokes = text.match(/(\\d+) strokes?/)
    return JSON.stringify({
      magicFound: !!magic,
      magicDisabled: magic ? magic.disabled : null,
      left: left ? left[0] : null,
      strokes: strokes ? strokes[0] : null,
      exhaustedNote: /resets at|allowance/i.test(text),
    })
  })()`),
)

notes.push(`studio → ${JSON.stringify(studio)}`)

if (!studio.magicFound) problems.push('the studio has no Magic Transform button')
if (studio.magicDisabled !== !expectAllowed)
  problems.push(`the Magic Transform button is disabled=${studio.magicDisabled}, expected ${!expectAllowed}`)
if (!studio.left) problems.push('the studio does not say how many generations are left today')
if (!expectAllowed && !studio.exhaustedNote)
  problems.push('the studio does not explain that the allowance is used up')
if (expectAllowed && studio.exhaustedNote)
  problems.push('the studio claims the allowance is used up while it is not')
if (!studio.strokes || studio.strokes.startsWith('0 '))
  problems.push(`the stroke was not registered (${studio.strokes})`)

/* ---- the result page, reached without a reload so the drawing survives ---- */

await evaluate(`(() => {
  window.history.pushState({}, '', '/result')
  window.dispatchEvent(new PopStateEvent('popstate', { state: {} }))
  return 'navigated'
})()`)
await sleep(1500)

const result = JSON.parse(
  await evaluate(`(() => {
    const buttons = [...document.querySelectorAll('button')]
    const regen = buttons.find((b) => /Regenerate in/.test(b.textContent || ''))
    const random = buttons.find((b) => /Generate 3 random styles/.test(b.textContent || ''))
    const text = document.body.innerText
    const left = text.match(/(\\d+) of (\\d+) generations left today/)
    return JSON.stringify({
      regenFound: !!regen,
      regenDisabled: regen ? regen.disabled : null,
      randomFound: !!random,
      randomDisabled: random ? random.disabled : null,
      left: left ? left[0] : null,
      onResultPage: /ai result/i.test(text),
    })
  })()`),
)

notes.push(`result → ${JSON.stringify(result)}`)

if (!result.onResultPage) problems.push('the result page did not render')
if (!result.regenFound) problems.push('the result page has no Regenerate button')
if (!result.randomFound) problems.push('the result page has no random-styles button')
if (result.regenDisabled !== !expectAllowed)
  problems.push(`the Regenerate button is disabled=${result.regenDisabled}, expected ${!expectAllowed}`)
if (result.randomDisabled !== !expectAllowed)
  problems.push(`the random-styles button is disabled=${result.randomDisabled}, expected ${!expectAllowed}`)
if (!result.left) problems.push('the result page does not say how many generations are left today')

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
  console.log('\nLimit UI checks failed.')
  process.exit(1)
}
console.log('\nLimit UI checks passed.')
process.exit(0)
