// Checks that a published site never asks its visitors for an API key.
//
// The check works out for itself what the build is like:
//
//   · a build WITH a key must not show the "no API key" notice, and pressing
//     Magic Transform must not produce an "API key" error;
//   · a build WITHOUT a key must say so plainly, and name the deployment
//     rather than the visitor.
//
// The image API is stubbed, so nothing is ever sent and no money is spent.
//
//   node .smoke/key-check.mjs

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = Number(process.env.PORT || 9353)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const problems = []
const notes = []

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-key-'))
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

await send('Page.navigate', { url: BASE + '/studio' }, sessionId)
await sleep(1500)

/* ---- wait for the studio to render, then see what this build carries ---- */

const box = JSON.parse(
  await evaluate(`(async () => {
    for (let attempt = 0; attempt < 30; attempt++) {
      const c = [...document.querySelectorAll('canvas')].find((el) => el.style.cursor === 'none')
      if (c) {
        const r = c.getBoundingClientRect()
        return JSON.stringify({ x: r.x, y: r.y, w: r.width, h: r.height })
      }
      await new Promise((r) => setTimeout(r, 300))
    }
    return JSON.stringify({ error: 'no ink canvas' })
  })()`),
)

const before = JSON.parse(
  await evaluate(`(() => {
    const text = document.body.innerText
    return JSON.stringify({
      notice: /No image API key in this build/.test(text),
    })
  })()`),
)

const hasKey = !before.notice
notes.push(`build → ${hasKey ? 'carries a key' : 'carries no key'}`)

/* ---- draw a stroke, and stub the image API so nothing is ever sent ---- */

if (box.error) {
  problems.push('the studio has no ink canvas to draw on')
} else {
  const points = []
  for (let i = 0; i <= 16; i++) {
    const t = i / 16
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

await evaluate(`(() => {
  window.__reqs = []
  const real = window.fetch.bind(window)
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  window.fetch = async (url, opts = {}) => {
    const u = String(url)
    if (u.includes('api.minimax.io')) {
      window.__reqs.push(u)
      return new Response(
        JSON.stringify({ request_id: 'req_test', data: [{ b64_json: PNG }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }
    return real(url, opts)
  }
  return true
})()`)

/* ---- press the button ---- */

await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find((x) => /Magic Transform/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(2000)

const after = JSON.parse(
  await evaluate(`(() => {
    const text = document.body.innerText
    const banner = text.match(/This site has no API key[^\\n]*/)
    return JSON.stringify({
      keyError: /no API key/i.test(text),
      banner: banner ? banner[0] : null,
      mentionsOwner: /owner needs to set/i.test(text),
      apiCalls: (window.__reqs || []).length,
    })
  })()`),
)

notes.push(`after pressing → ${JSON.stringify(after)}`)

if (hasKey) {
  if (after.keyError) problems.push('a build with a key still asks for one')
  if (after.apiCalls > 0) notes.push(`the stub answered ${after.apiCalls} request(s) — nothing left the machine`)
} else {
  if (!after.keyError) problems.push('a build without a key does not say so')
  if (!after.mentionsOwner) problems.push('the message does not name the deployment as the thing to fix')
  if (after.apiCalls > 0) problems.push('a request was sent even though there is no key')
}

/* ---- the settings sheet says which key is in use ---- */

await evaluate(`(() => {
  window.dispatchEvent(new CustomEvent('dv:settings'))
  return true
})()`)
await sleep(900)

const sheet = JSON.parse(
  await evaluate(`(() => {
    const dialog = document.querySelector('[role="dialog"]')
    const text = dialog ? dialog.innerText : document.body.innerText
    return JSON.stringify({
      open: !!dialog,
      builtIn: /key built into this site/i.test(text),
      none: /No key in this build/i.test(text),
      stored: /key stored in this browser/i.test(text),
    })
  })()`),
)

notes.push(`settings sheet → ${JSON.stringify(sheet)}`)

if (!sheet.open) problems.push('the settings sheet did not open')
if (hasKey && !sheet.builtIn) problems.push('the settings sheet does not report the built-in key')
if (!hasKey && !sheet.none) problems.push('the settings sheet does not report that there is no key')

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
  console.log('\nKey checks failed.')
  process.exit(1)
}
console.log('\nKey checks passed.')
process.exit(0)
