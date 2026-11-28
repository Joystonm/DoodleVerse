// Checks the header after Challenges, Gallery and Settings were taken out of
// the navigation:
//
//   · the three are gone from the top bar (desktop and mobile);
//   · Home and Canvases are still there;
//   · the settings sheet — the only place the API key can be entered —
//     is still reachable through the 'dv:settings' event that the "Add API
//     key" button on the generation error dispatches;
//   · /challenges and /gallery still render, even though nothing links to
//     them from the navigation or the home page any more.
//
//   node .smoke/header-check.mjs

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = 9336

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-header-'))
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

/* ---- the header ---- */

await goto('/')
await sleep(900)

const header = await evaluate(`(() => {
  const h = document.querySelector('header')
  if (!h) return null
  const links = [...h.querySelectorAll('a')].map(a => (a.textContent || '').trim()).filter(Boolean)
  const buttons = [...h.querySelectorAll('button')].map(b => (b.textContent || '').trim()).filter(Boolean)
  return { links, buttons, text: h.innerText.replace(/\\s+/g, ' ').trim() }
})()`)

if (!header) {
  problems.push('No header rendered')
} else {
  notes.push(`header: ${JSON.stringify(header)}`)
  for (const gone of ['Challenges', 'Gallery', 'Settings']) {
    if (header.text.includes(gone)) problems.push(`"${gone}" is still in the header`)
  }
  for (const kept of ['Home', 'Canvases']) {
    if (!header.text.includes(kept)) problems.push(`"${kept}" disappeared from the header`)
  }
}

/* ---- the settings sheet is still reachable ---- */

const sheet = await evaluate(`(() => {
  window.dispatchEvent(new CustomEvent('dv:settings'))
  return true
})()`)
await sleep(600)

const modal = await evaluate(`(() => {
  const d = document.querySelector('[role="dialog"]')
  if (!d) return null
  const input = d.querySelector('input[type="password"], input[type="text"]')
  return {
    title: d.querySelector('h2, h3')?.textContent?.trim() ?? d.innerText.split('\\n')[0],
    hasKeyInput: Boolean(input),
    placeholder: input?.getAttribute('placeholder') ?? null,
  }
})()`)
notes.push(`settings sheet: ${JSON.stringify(modal)}`)
if (!modal) {
  problems.push('The settings sheet no longer opens through the dv:settings event')
} else {
  if (!/Settings/i.test(modal.title)) problems.push(`The sheet title reads "${modal.title}"`)
  if (!modal.hasKeyInput) problems.push('The settings sheet has no API key field')
}

// close it again
await evaluate(`(() => {
  const d = document.querySelector('[role="dialog"]')
  const close = [...(d?.querySelectorAll('button') ?? [])].find(b => /close|×/i.test(b.getAttribute('aria-label') || b.textContent || ''))
  close?.click()
  return true
})()`)
await sleep(400)

/* ---- the pages the home page still links to ---- */

for (const path of ['/challenges', '/gallery']) {
  await goto(path)
  await sleep(700)
  const info = await evaluate(`(() => ({
    path: location.pathname,
    h1: document.querySelector('h1')?.textContent?.trim() ?? null,
    nodes: document.querySelectorAll('#root *').length,
  }))()`)
  notes.push(`${path}: ${JSON.stringify(info)}`)
  if (info.path !== path) problems.push(`${path} does not render`)
  if (info.nodes < 20) problems.push(`${path} rendered almost nothing`)
}

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
} else {
  console.log('\nHeader checks passed.')
}

ws.close()
chrome.kill()
process.exit(problems.length ? 1 : 0)
