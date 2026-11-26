/**
 * Storage health check.
 *
 * Opens the app in headless Chrome and asks the browser whether IndexedDB is
 * actually usable on this origin — the one thing that silently breaks the
 * gallery and session persistence when it misbehaves.
 *
 * Dependency-free, like the rest of the harness.
 *
 *   node .smoke/idb-probe.mjs
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = Number(process.env.PORT || 9345)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-idb-'))
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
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
        reject(new Error(`timeout: ${method}`))
      }
    }, 30000)
  })
}

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)

const evaluate = async (expression) => {
  const r = await send(
    'Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true },
    sessionId,
  )
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  }
  return r.result.value
}

/** Ask the page whether IndexedDB is usable right now. */
const health = async (label) => {
  const result = await evaluate(`(async () => {
    const timeout = (p, l, ms = 10000) =>
      Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT ' + l)), ms))])
    const out = {}
    try {
      const db = await timeout(new Promise((res, rej) => {
        // No version: opening must never trigger an upgrade transaction.
        const r = indexedDB.open('doodlevelse')
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
        r.onblocked = () => rej(new Error('blocked'))
      }), 'open')
      out.stores = [...db.objectStoreNames]
      const count = await timeout(new Promise((res) => {
        const t = db.transaction(['meta', 'artworks'], 'readonly')
        const a = t.objectStore('artworks').count()
        const m = t.objectStore('meta').count()
        t.oncomplete = () => res({ artworks: a.result, meta: m.result })
        t.onerror = () => res({ error: String(t.error) })
      }), 'count')
      out.counts = count
    } catch (e) {
      out.error = String((e && e.message) || e)
    }
    return out
  })()`)
  const ok = !result.error && result.stores?.includes('meta')
  console.log(`${ok ? 'OK  ' : 'FAIL'} ${label}: ${JSON.stringify(result)}`)
  return ok
}

// about:blank has an opaque origin where IndexedDB is denied, so load the app.
await send('Page.navigate', { url: BASE + '/' }, sessionId)
await sleep(2500)
const ok = await health('after first load')

chrome.kill()
process.exit(ok ? 0 : 1)
