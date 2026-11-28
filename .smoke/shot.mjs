/**
 * Screenshot helper: node .smoke/shot.mjs <path> [width] [height] [outName]
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = Number(process.env.PORT || 9350)

const path = process.argv[2] || '/studio'
const width = Number(process.argv[3] || 1440)
const height = Number(process.argv[4] || 900)
const outName = process.argv[5] || 'studio'
const full = process.argv[6] === 'full'
// Optional JS run in the page right before the screenshot (e.g. open a menu).
const preScript = process.argv[7] || ''

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-shot-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--window-size=${width},${height}`,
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
      if (pending.has(id)) { pending.delete(id); reject(new Error('timeout: ' + method)) }
    }, 30000)
  })
}

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Log.enable', {}, sessionId)

// Surface anything the page complains about — a blank screenshot is usually
// a runtime error, and it is much faster to read it than to guess.
const pageErrors = []
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data)
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails
    pageErrors.push('exception: ' + (d.exception?.description || d.text))
  } else if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    pageErrors.push(
      'console.error: ' +
        msg.params.args.map((a) => a.description || a.value).join(' '),
    )
  } else if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
    pageErrors.push('log: ' + msg.params.entry.text)
  }
})

await send('Emulation.setDeviceMetricsOverride', {
  width,
  height,
  deviceScaleFactor: 1,
  mobile: width < 700,
}, sessionId)

const targetUrl = BASE + path
console.log('navigating to', JSON.stringify(targetUrl))
await send('Page.navigate', { url: targetUrl }, sessionId)
await sleep(3500)

// Optional: draw a squiggle on the canvas so a screenshot shows real ink.
// This runs before the script so a script can act on the drawing.
if (process.argv[8] === 'drag') {
  await send('Runtime.enable', {}, sessionId)
  // The canvas may not be mounted yet — poll for it rather than give up.
  let box = null
  for (let attempt = 0; attempt < 12 && !box; attempt++) {
    const { result, exceptionDetails } = await send(
      'Runtime.evaluate',
      {
        expression: `(() => {
          const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
          if (!c) return JSON.stringify({ error: 'no ink canvas' })
          const r = c.getBoundingClientRect()
          return JSON.stringify({ x: r.x, y: r.y, w: r.width, h: r.height })
        })()`,
        returnByValue: true,
      },
      sessionId,
    )
    if (exceptionDetails) {
      console.error('drag evaluate error:', JSON.stringify(exceptionDetails).slice(0, 300))
    }
    const parsed = JSON.parse(result.value)
    if (!parsed.error) box = parsed
    else await sleep(400)
  }
  if (!box) {
    console.error('drag skipped: no ink canvas')
    box = { x: 0, y: 0, w: 0, h: 0 }
  }
  const pts = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    pts.push({
      x: box.x + box.w * (0.25 + 0.5 * t),
      y: box.y + box.h * (0.55 - 0.22 * Math.sin(t * 6)),
    })
  }  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }, sessionId)
  for (const p of pts.slice(1)) {
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1, pointerType: 'mouse' }, sessionId)
  }
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts.at(-1).x, y: pts.at(-1).y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' }, sessionId)
  await sleep(600)
}

if (preScript) {
  await send('Runtime.enable', {}, sessionId)
  const r = await send(
    'Runtime.evaluate',
    { expression: preScript, awaitPromise: true, returnByValue: true },
    sessionId,
  )
  if (r.exceptionDetails) {
    console.error('preScript error:', JSON.stringify(r.exceptionDetails).slice(0, 300))
  }
  if (r.result && r.result.value !== undefined) {
    console.log('preScript →', JSON.stringify(r.result.value))
  }
  await sleep(700)
}

const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: full }, sessionId)
const out = join('.smoke', `${outName}.png`)
writeFileSync(out, Buffer.from(data, 'base64'))
console.log('wrote', out, `${width}x${height}`)
if (pageErrors.length) {
  console.log('--- page errors ---')
  for (const e of pageErrors.slice(0, 10)) console.log(e)
}

chrome.kill()
process.exit(0)
