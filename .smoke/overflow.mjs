/**
 * Layout probe: node .smoke/overflow.mjs <path> [width] [height]
 *
 * Loads the app at a given viewport and reports every element whose box is
 * wider than the viewport, so horizontal overflow can be traced to the exact
 * node instead of guessed at from a screenshot.
 */
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = Number(process.env.PORT || 9352)

const path = process.argv[2] || '/studio'
const width = Number(process.argv[3] || 390)
const height = Number(process.argv[4] || 844)

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-ovf-'))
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
    }, 40000)
  })
}

const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
await send('Page.enable', {}, sessionId)
await send('Runtime.enable', {}, sessionId)
await send('Emulation.setDeviceMetricsOverride', {
  width,
  height,
  deviceScaleFactor: 1,
  mobile: width < 700,
}, sessionId)

await send('Page.navigate', { url: BASE + path }, sessionId)
await sleep(3200)

const expr = `(() => {
  const vw = document.documentElement.clientWidth
  const out = []
  const selfOverflow = []
  for (const el of document.querySelectorAll('*')) {
    const r = el.getBoundingClientRect()
    if (r.width === 0 && r.height === 0) continue
    if (el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0) {
      selfOverflow.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.getAttribute('class') || '').slice(0, 90),
        clientW: el.clientWidth,
        scrollW: el.scrollWidth,
        overflowX: getComputedStyle(el).overflowX,
        text: (el.textContent || '').trim().slice(0, 30),
      })
    }
    if (r.right > vw + 1 || r.width > vw + 1) {
      out.push({
        tag: el.tagName.toLowerCase(),
        cls: (el.getAttribute('class') || '').slice(0, 110),
        w: Math.round(r.width),
        left: Math.round(r.left),
        right: Math.round(r.right),
        overflowX: getComputedStyle(el).overflowX,
        text: (el.textContent || '').trim().slice(0, 40),
      })
    }
  }
  return JSON.stringify({
    vw,
    docScrollWidth: document.documentElement.scrollWidth,
    count: out.length,
    items: out.slice(0, 12),
    selfOverflow: selfOverflow.slice(0, 25),
    minContent: (() => {
      const probe = document.createElement('div')
      probe.style.cssText = 'position:absolute;left:-99999px;top:0;width:min-content;visibility:hidden'
      document.body.appendChild(probe)
      const res = []
      const grids = [...document.querySelectorAll('div.grid')].filter((g) => g.children.length)
      for (const g of grids.slice(0, 6)) {
        for (const child of [...g.children]) {
          const clone = child.cloneNode(true)
          probe.innerHTML = ''
          probe.appendChild(clone)
          const w = Math.round(clone.getBoundingClientRect().width)
          if (w > vw - 40) {
            res.push({
              parent: (g.getAttribute('class') || '').slice(0, 60),
              tag: child.tagName.toLowerCase(),
              cls: (child.getAttribute('class') || '').slice(0, 60),
              minContent: w,
              text: (child.textContent || '').trim().slice(0, 40),
            })
          }
        }
      }
      probe.remove()
      return res
    })(),
  })
})()`

const res = await send(
  'Runtime.evaluate',
  { expression: expr, returnByValue: true, awaitPromise: true },
  sessionId,
)

console.log(res.result?.value ?? JSON.stringify(res))
chrome.kill()
process.exit(0)
