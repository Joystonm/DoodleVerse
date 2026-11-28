// Isolation check: does the studio session actually survive a reload?
//
// The full smoke test reports IndexedDB problems, but it probes the database
// from inside the app page while the app holds its own connection. This script
// does the same thing without the rest of the suite, so a failure here is a
// real persistence bug rather than a side effect of the long run.
//
//   node .smoke/persist-check.mjs

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = 9335

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-persist-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-extensions',
    '--window-size=1440,1000',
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
  throw new Error('Chrome did not expose a debugging endpoint')
}

class Cdp {
  constructor(ws) {
    this.ws = ws
    this.id = 0
    this.pending = new Map()
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id == null) return
      const p = this.pending.get(msg.id)
      if (!p) return
      this.pending.delete(msg.id)
      msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
    })
  }
  send(method, params = {}, sessionId) {
    const id = ++this.id
    const payload = { id, method, params }
    if (sessionId) payload.sessionId = sessionId
    this.ws.send(JSON.stringify(payload))
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id)
          reject(new Error(`timeout: ${method}`))
        }
      }, 30000)
    })
  }
}

const problems = []
const notes = []

const ws = new WebSocket(await browserWs())
await new Promise((res, rej) => {
  ws.addEventListener('open', res, { once: true })
  ws.addEventListener('error', rej, { once: true })
})
const cdp = new Cdp(ws)

const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
const S = sessionId
await cdp.send('Runtime.enable', {}, S)
await cdp.send('Page.enable', {}, S)

async function evaluate(expression) {
  const r = await cdp.send(
    'Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true },
    S,
  )
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}

async function goto(path) {
  await cdp.send('Page.navigate', { url: BASE + path }, S)
  for (let i = 0; i < 80; i++) {
    await sleep(150)
    try {
      const n = await evaluate(`document.querySelectorAll('#root *').length`)
      if (n > 20) return
    } catch {}
  }
}

await goto('/studio')
await sleep(900)

/* draw one stroke */
const b = await evaluate(`(() => {
  const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
  const r = c.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})()`)
const pts = []
for (let i = 0; i <= 16; i++) {
  const t = i / 16
  pts.push({ x: b.x + b.w * (0.3 + 0.4 * t), y: b.y + b.h * (0.4 + 0.2 * Math.sin(t * 5)) })
}
await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }, S)
for (const p of pts.slice(1)) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1, pointerType: 'mouse' }, S)
}
await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts.at(-1).x, y: pts.at(-1).y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' }, S)
await sleep(600)

const drawn = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
notes.push(`strokes drawn: ${drawn}`)
if (Number(drawn) < 1) problems.push('Could not draw a stroke')

/* give the session saver time to write */
await sleep(2500)

const beforeReload = await evaluate(`(async () => {
  const withTimeout = (p, ms, label) =>
    Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT ' + label)), ms))])
  const out = { dbs: null, row: null }
  try {
    out.dbs = await withTimeout(indexedDB.databases().then((d) => d.map((x) => x.name)), 8000, 'databases')
  } catch (e) { out.dbsError = String(e.message || e) }
  try {
    const db = await withTimeout(new Promise((res, rej) => {
      const r = indexedDB.open('doodlevelse')
      r.onsuccess = () => res(r.result)
      r.onerror = () => rej(r.error)
      r.onblocked = () => rej(new Error('blocked'))
    }), 8000, 'open')
    const row = await withTimeout(new Promise((res) => {
      const t = db.transaction('meta', 'readonly').objectStore('meta').get('session')
      t.onsuccess = () => res(t.result)
      t.onerror = () => res(null)
    }), 8000, 'read')
    out.row = row ? { strokes: row.value?.strokes?.length ?? null, themeId: row.value?.themeId ?? null } : null
  } catch (e) { out.openError = String(e.message || e) }
  return out
})()`)
notes.push(`before reload: ${JSON.stringify(beforeReload)}`)
if (!beforeReload.row || !beforeReload.row.strokes) {
  problems.push('The studio session was not written to IndexedDB')
}

/* reload and see whether the drawing comes back */
await goto('/studio')
await sleep(2000)
const afterReload = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
notes.push(`strokes after reload: ${afterReload}`)
if (Number(afterReload) !== Number(drawn)) {
  problems.push(`The drawing was not restored after a reload (${drawn} → ${afterReload})`)
}

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
} else {
  console.log('\nPersistence works.')
}

ws.close()
chrome.kill()
process.exit(problems.length ? 1 : 0)
