// Headless smoke test: drives Chrome over CDP with no extra dependencies.
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = 9333

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-chrome-'))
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
    this.listeners = []
    ws.addEventListener('message', (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.id != null) {
        const p = this.pending.get(msg.id)
        if (p) {
          this.pending.delete(msg.id)
          msg.error ? p.reject(new Error(JSON.stringify(msg.error))) : p.resolve(msg.result)
        }
      } else {
        for (const l of this.listeners) l(msg)
      }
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
      }, 70000)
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

cdp.listeners.push((msg) => {
  if (msg.method === 'Runtime.exceptionThrown') {
    const d = msg.params.exceptionDetails
    problems.push(`EXCEPTION: ${d.exception?.description || d.text} @ ${d.url || ''}:${d.lineNumber}`)
  }
  if (msg.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(msg.params.type)) {
    const text = msg.params.args.map((a) => a.description ?? a.value).join(' ')
    if (text.includes('favicon') || text.includes('fonts.googleapis')) return
    if (msg.params.type === 'error') problems.push(`CONSOLE ERROR: ${text}`)
  }
  if (msg.method === 'Log.entryAdded') {
    const e = msg.params.entry
    if (e.level === 'error' && !/favicon|fonts\.googleapis/.test(e.text + (e.url || ''))) {
      problems.push(`LOG ERROR: ${e.text} ${e.url || ''}`)
    }
  }
})

const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
const S = sessionId

await cdp.send('Runtime.enable', {}, S)
await cdp.send('Log.enable', {}, S)
await cdp.send('Page.enable', {}, S)

let evalSeq = 0
const TRACE = process.env.DV_TRACE === '1'
async function evaluate(expression) {
  if (TRACE) {
    const seq = ++evalSeq
    process.stderr.write(`    · eval #${seq}: ${String(expression).replace(/\s+/g, ' ').slice(0, 70)}\n`)
  }
  const r = await cdp.send(
    'Runtime.evaluate',
    { expression, awaitPromise: true, returnByValue: true },
    S,
  )
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  }
  return r.result.value
}

async function goto(path) {
  await cdp.send('Page.navigate', { url: BASE + path }, S)
  // Wait for React to actually mount something rather than a fixed sleep.
  for (let i = 0; i < 80; i++) {
    await sleep(150)
    try {
      const n = await evaluate(`document.querySelectorAll('#root *').length`)
      if (n > 20) return
    } catch {}
  }
}

/**
 * Is IndexedDB usable in this page right now? Checks the database list and
 * opens a connection without a version (so it never triggers an upgrade).
 */
async function idbHealth(label) {
  const r = await evaluate(`(async () => {
    const timeout = (p, l, ms = 45000) =>
      Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT ' + l)), ms))])
    const out = {}
    try { out.dbs = await timeout(indexedDB.databases().then((d) => d.map((x) => x.name)), 'databases') }
    catch (e) { out.dbsError = String(e.message || e) }
    const t0 = Date.now()
    try {
      const db = await timeout(new Promise((res, rej) => {
        const r = indexedDB.open('doodlevelse')
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
        r.onblocked = () => rej(new Error('blocked'))
      }), 'open')
      out.stores = [...db.objectStoreNames]
      out.openMs = Date.now() - t0
    } catch (e) { out.openError = String((e && e.message) || e); out.openMs = Date.now() - t0 }
    return out
  })()`)
  notes.push(`IndexedDB @ ${label}: ${JSON.stringify(r)}`)
  return r
}

const routes = [
  ['/', 'Home'],
  ['/canvas', 'Canvas selector'],
  ['/studio', 'Studio'],
  ['/result', 'AI result'],
  ['/challenges', 'Challenges'],
  ['/gallery', 'Gallery'],
]

for (const [path, name] of routes) {
  problems.length = 0
  await goto(path)
  const info = await evaluate(`(() => {
    const root = document.getElementById('root')
    return {
      nodes: root ? root.querySelectorAll('*').length : 0,
      h1: document.querySelector('h1')?.textContent?.trim() ?? null,
      canvases: document.querySelectorAll('canvas').length,
      title: document.title,
      bodyText: document.body.innerText.slice(0, 160).replace(/\\s+/g, ' '),
    }
  })()`)
  if (info.nodes < 20) problems.push(`PAGE ${path} rendered almost nothing (${info.nodes} nodes)`)
  notes.push(`${name.padEnd(16)} ${String(info.nodes).padStart(5)} nodes · ${info.canvases} canvas · "${info.h1 ?? info.bodyText}���"`)
  if (problems.length) {
    for (const p of problems) console.log(`  !! ${path} → ${p}`)
  }
}

/* ---- interactive drawing test on /studio ---- */
console.log('\n--- drawing test ---')
await goto('/studio')
await sleep(800)
await idbHealth('studio after route sweep')

const box = await evaluate(`(() => {
  // The ink layer is the only canvas with cursor:none; theme previews are smaller.
  const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
  if (!c) return null
  const r = c.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
})()`)
if (!box) {
  problems.push('No interactive canvas found on /studio')
} else {
  const before = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
  const pts = []
  for (let i = 0; i <= 24; i++) {
    const t = i / 24
    pts.push({
      x: box.x + box.w * (0.2 + 0.6 * t),
      y: box.y + box.h * (0.35 + 0.3 * Math.sin(t * Math.PI * 2)),
    })
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }, S)
  for (const p of pts.slice(1)) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1, pointerType: 'mouse' }, S)
    await sleep(12)
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts.at(-1).x, y: pts.at(-1).y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' }, S)
  await sleep(600)
  const after = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
  const inked = await evaluate(`(() => {
    const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
    const ctx = c.getContext('2d')
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    let n = 0
    for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++
    return n
  })()`)
  notes.push(`strokes: ${before} → ${after}; inked pixels on ink layer: ${inked} (canvas ${box.w}x${box.h})`)
  if (Number(after) <= Number(before)) problems.push('Drawing did not register a stroke')
  if (inked < 200) problems.push(`Ink layer looks empty (${inked} px)`)

  /* undo via keyboard */
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }, S)
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }, S)
  await sleep(500)
  const undone = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
  notes.push(`after Ctrl+Z: ${undone} strokes`)
  if (Number(undone) >= Number(after)) problems.push('Ctrl+Z did not undo the stroke')

  /* redo via keyboard */
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 10 }, S)
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 10 }, S)
  await sleep(500)
  const redone = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
  notes.push(`after Ctrl+Shift+Z: ${redone} strokes`)
  if (Number(redone) <= Number(undone)) problems.push('Ctrl+Shift+Z did not redo the stroke')
}

/* ---- theme switching keeps the drawing ---- */
console.log('--- theme switch ---')
await goto('/studio')
await sleep(900)

async function drawWave() {
  const b = await evaluate(`(() => {
    const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
    const r = c.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })()`)
  const pts = []
  for (let i = 0; i <= 20; i++) {
    const t = i / 20
    pts.push({ x: b.x + b.w * (0.25 + 0.5 * t), y: b.y + b.h * (0.5 + 0.2 * Math.sin(t * 6)) })
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: pts[0].x, y: pts[0].y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }, S)
  for (const p of pts.slice(1)) {
    await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p.x, y: p.y, button: 'left', buttons: 1, pointerType: 'mouse' }, S)
  }
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: pts.at(-1).x, y: pts.at(-1).y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' }, S)
  await sleep(500)
}

const strokeText = () => evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
const inkPixels = () => evaluate(`(() => {
  const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  let n = 0
  for (let i = 3; i < d.length; i += 4) if (d[i] > 8) n++
  return n
})()`)

/**
 * Intercept every image API call with a stub and record what was sent.
 *
 * This is installed before *any* button that can generate is clicked, so the
 * test can never reach the real API — not even when the machine running it
 * has a VITE_IMAGE_API_KEY in .env.
 */
const installApiStub = () =>
  evaluate(`(() => {
    localStorage.setItem('doodlevelse.imageApi.apiKey', 'test-key-123')
    window.__reqs = []
    const real = window.fetch.bind(window)
    const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    window.fetch = async (url, opts = {}) => {
      const u = String(url)
      if (u.includes('api.minimax.io')) {
        const b = JSON.parse(opts.body)
        window.__reqs.push({
          url: u,
          method: opts.method,
          auth: opts.headers?.Authorization ?? null,
          contentType: opts.headers?.['Content-Type'] ?? null,
          model: b.model,
          n: b.n,
          response_format: b.response_format,
          aspect_ratio: b.aspect_ratio,
          area: b.area,
          promptHead: (b.prompt || '').slice(0, 90),
          promptHasArtDirection: /ART DIRECTION/i.test(b.prompt || ''),
          promptHasSubjectFidelity: /SUBJECT FIDELITY/i.test(b.prompt || ''),
          imageRefPrefix: b.images?.[0]?.image_url?.slice(0, 22) ?? null,
          imageRefLength: b.images?.[0]?.image_url?.length ?? 0,
          subjectReference: b.subject_reference ? b.subject_reference[0]?.type ?? null : null,
        })
        return new Response(
          JSON.stringify({ request_id: 'req_test', data: [{ b64_json: PNG }, { b64_json: PNG }, { b64_json: PNG }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return real(url, opts)
    }
    return true
  })()`)

await drawWave()
const beforeSwitch = await strokeText()
const inkBefore = await inkPixels()

// Open the theme dropdown, then pick Blueprint.
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Vintage Parchment/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(500)
const picked = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Blueprint/.test((x.textContent || '').trim()))
  b?.click()
  return !!b
})()`)
await sleep(700)
const afterSwitch = await strokeText()
const inkAfter = await inkPixels()
const themeNow = await evaluate(`document.body.innerText.includes('Blueprint')`)
notes.push(`theme switch: strokes ${beforeSwitch} → ${afterSwitch}, ink px ${inkBefore} → ${inkAfter}, blueprint active: ${themeNow}`)
if (!picked) problems.push('Could not find the Blueprint theme in the dropdown')
if (beforeSwitch !== afterSwitch) problems.push('Theme switch changed the stroke count')
if (inkAfter < inkBefore * 0.5) problems.push('Theme switch wiped the drawing')

/* ---- challenges: start a challenge ---- */
console.log('--- challenges ---')
await goto('/challenges')
await sleep(700)
const challengeInfo = await evaluate(`(() => {
  const btn = [...document.querySelectorAll('button')].find(b => /Start challenge|Draw it again/.test(b.textContent || ''))
  if (!btn) return { clicked: false }
  btn.click()
  return { clicked: true }
})()`)
await sleep(1200)
const inStudio = await evaluate(`location.pathname`)
notes.push(`challenge start → route ${inStudio}`)
if (challengeInfo.clicked && inStudio !== '/studio') problems.push('Start challenge did not navigate to /studio')
const timerVisible = await evaluate(`document.body.innerText.match(/\\d+:\\d\\d/) ? true : false`)
notes.push(`challenge timer rendered: ${timerVisible}`)

/* ---- gallery round-trip ---- */
console.log('--- gallery ---')
await goto('/gallery')
await sleep(700)
const galleryState = await evaluate(`document.body.innerText.slice(0, 200).replace(/\\s+/g,' ')`)
notes.push(`gallery: ${galleryState}`)

/* ---- tools, roulette, transform-without-key, save-to-gallery ---- */
console.log('--- tools ---')
await goto('/studio')
await sleep(900)
const toolNames = await evaluate(`(() => {
  return [...document.querySelectorAll('button[aria-label]')].map(b => b.getAttribute('aria-label'))
})()`)
const expectedTools = ['Pencil','Pen','Marker','Brush','Spray','Watercolour','Chalk','Pixel','Eraser','Line','Rectangle','Circle']
for (const t of expectedTools) {
  if (!toolNames.includes(t)) problems.push(`Tool button missing: ${t}`)
}
notes.push(`tool buttons found: ${toolNames.filter(t => expectedTools.includes(t)).length}/12`)

/* switch to Spray and confirm the footer follows */
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button[aria-label]')].find(x => x.getAttribute('aria-label') === 'Spray')
  b?.click()
  return !!b
})()`)
await sleep(400)
const activeTool = await evaluate(`document.body.innerText.match(/(\\w+) · (\\d+)px/)?.[1] ?? '?'`)
notes.push(`active tool after clicking Spray: ${activeTool}`)
if (activeTool !== 'spray') problems.push(`Tool switch did not take effect (footer shows "${activeTool}")`)

/* draw with the spray tool so the gallery entry has content */
await drawWave()
const sprayStrokes = await strokeText()
notes.push(`spray strokes: ${sprayStrokes}`)

/* ---- style roulette ---- */
console.log('--- style roulette ---')
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Spin$/.test((x.textContent || '').trim()))
  b?.click()
  return !!b
})()`)
await sleep(2600)
const roulette = await evaluate(`(() => {
  const btns = [...document.querySelectorAll('button')].map(b => b.textContent || '')
  const use = btns.filter(t => /^Use /.test(t.trim()))
  return { count: use.length, sample: use.slice(0, 3).map(t => t.trim()) }
})()`)
notes.push(`roulette picked: ${roulette.count} styles (${roulette.sample.join(' | ')})`)
if (roulette.count < 3) problems.push(`Style roulette produced ${roulette.count} slots, expected 3`)

/* ---- transform with no API key must fail gracefully ---- */
console.log('--- magic transform without key ---')
// The stub goes in first: if this machine has VITE_IMAGE_API_KEY in .env the
// app has a key anyway, and the request must not reach the real API.
await installApiStub()
await evaluate(`(() => {
  localStorage.removeItem('doodlevelse.imageApi.apiKey')
  return true
})()`)
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Magic Transform/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(1500)
const errText = await evaluate(`document.body.innerText`)
const graceful = /API key required/i.test(errText)
const attempted = await evaluate(`(window.__reqs || []).length`)
if (graceful) {
  notes.push('transform without key → graceful error: true')
} else if (attempted > 0) {
  notes.push(
    'transform without key → not exercised: an API key is configured in the environment',
  )
} else {
  notes.push('transform without key → graceful error: false')
  problems.push('Magic Transform did not report a missing API key')
}
for (const p of problems) console.log(`  !! ${p}`)

/* ---- save to gallery (IndexedDB round trip) ---- */
console.log('--- save to gallery ---')
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Save/.test((x.textContent || '').trim()))
  b?.click()
  return !!b
})()`)
await sleep(1500)
const toast = await evaluate(`document.body.innerText.includes('Saved to your gallery')`)
notes.push(`save toast shown: ${toast}`)

/* is IndexedDB still healthy right after the save? */
await idbHealth('right after save')

await goto('/gallery')
await sleep(900)
const galleryAfter = await evaluate(`(() => {
  const txt = document.body.innerText
  return { empty: txt.includes('Your gallery is empty'), len: txt.length, hasTitle: /Vintage Parchment|Blueprint/.test(txt) }
})()`)
notes.push(`gallery after save: empty=${galleryAfter.empty}, mentions theme=${galleryAfter.hasTitle}`)
if (galleryAfter.empty) problems.push('Saved artwork did not appear in the gallery')

/* open the detail modal and check the compare action exists */
await idbHealth('gallery after save')
await evaluate(`(() => {
  const cards = [...document.querySelectorAll('button')].filter(x => x.querySelector('img'))
  cards[0]?.click()
  return cards.length
})()`)
await sleep(800)
const modal = await evaluate(`(() => {
  const d = document.querySelector('[role="dialog"]')
  if (!d) return null
  const labels = [...d.querySelectorAll('button')].map(b => b.textContent.trim()).filter(Boolean)
  return { title: d.getAttribute('aria-label'), buttons: labels }
})()`)
notes.push(`detail modal: ${modal ? `${modal.title} → [${modal.buttons.join(', ')}]` : 'NOT OPEN'}`)
if (!modal) problems.push('Gallery detail modal did not open')
else {
  for (const need of ['Recreate in studio', 'Delete']) {
    if (!modal.buttons.some((b) => b.includes(need))) problems.push(`Detail modal missing "${need}"`)
  }
}

/* ---- mocked image API: request shape + no duplicate requests ---- */
console.log('--- image API request shape ---')
await goto('/studio')
await sleep(900)
await installApiStub()

await drawWave()
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Magic Transform/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(3000)

const reqs = await evaluate(`window.__reqs`)
notes.push(`API requests made: ${reqs.length}`)

/* the SPA result page, before any reload */
const spaResults = await evaluate(`(() => {
  const txt = document.body.innerText
  return {
    path: location.pathname,
    count: (txt.match(/(\\d+) results?/) || [])[1] ?? '0',
    imgs: document.querySelectorAll('img').length,
    head: txt.slice(0, 120).replace(/\\s+/g, ' '),
  }
})()`)
notes.push(`SPA result page: path=${spaResults.path}, ${spaResults.count} results, ${spaResults.imgs} images — "${spaResults.head}"`)
if (spaResults.path !== '/result') problems.push(`Expected to land on /result after generating, got ${spaResults.path}`)
if (Number(spaResults.count) < 3) problems.push(`SPA result page shows ${spaResults.count} variations right after generating, expected 3`)

/* what actually landed in IndexedDB? */
const sessionDump = await evaluate(`(async () => {
  const out = { steps: [] }
  const mark = (s) => { out.steps.push(s) }
  const timeout = (p, label, ms = 45000) =>
    Promise.race([
      p,
      new Promise((_, rej) => setTimeout(() => rej(new Error('TIMEOUT at ' + label)), ms)),
    ])
  try {
    mark('databases:start')
    out.dbNames = await timeout(
      indexedDB.databases().then((d) => d.map((x) => x.name + '@' + x.version)),
      'indexedDB.databases',
    )
    mark('databases:done')
    mark('open:start')
    const db = await timeout(
      new Promise((res, rej) => {
        const r = indexedDB.open('doodlevelse')
        r.onsuccess = () => res(r.result)
        r.onerror = () => rej(r.error)
        r.onblocked = () => rej(new Error('blocked'))
      }),
      'indexedDB.open',
    )
    mark('open:done')
    const row = await timeout(
      new Promise((res) => {
        const t = db.transaction('meta', 'readonly').objectStore('meta').get('session')
        t.onsuccess = () => res(t.result)
        t.onerror = () => res(null)
      }),
      'transaction get',
    )
    mark('read:done')
    if (!row) return { ...out, present: false }
    const v = row.value || {}
    return {
      ...out,
      present: true,
      keys: Object.keys(v),
      strokes: v.strokes?.length ?? null,
      variations: v.variations?.length ?? null,
      variationKeys: v.variations?.[0] ? Object.keys(v.variations[0]) : null,
      themeId: v.themeId ?? null,
    }
  } catch (e) {
    out.error = String((e && e.message) || e)
    return out
  }
})()`)
notes.push(`session in IndexedDB: ${JSON.stringify(sessionDump)}`)
if (reqs.length !== 1) problems.push(`Expected exactly 1 API request for 3 variations, got ${reqs.length}`)
if (reqs[0]) {
  const r = reqs[0]
  notes.push(`  url=${r.url}`)
  notes.push(`  method=${r.method} auth=${r.auth} content-type=${r.contentType}`)
  notes.push(`  model=${r.model} n=${r.n} response_format=${r.response_format} area=${r.area} aspect=${r.aspect_ratio}`)
  notes.push(`  prompt: art-direction=${r.promptHasArtDirection} subject-fidelity=${r.promptHasSubjectFidelity}`)
  notes.push(`  image reference: ${r.imageRefPrefix}… (${r.imageRefLength} chars)`)
  if (!r.url.endsWith('/v1/images/edits')) problems.push(`Unexpected endpoint: ${r.url}`)
  if (r.method !== 'POST') problems.push(`Unexpected method: ${r.method}`)
  if (r.auth !== 'Bearer test-key-123') problems.push(`Authorization header wrong: ${r.auth}`)
  if (!r.imageRefPrefix?.startsWith('data:image/png;base64')) {
    problems.push(`The drawing was not sent as a base64 image reference (got ${r.imageRefPrefix})`)
  }
  if (r.imageRefLength < 5000) problems.push(`Image reference looks too small to be a real drawing (${r.imageRefLength} chars)`)
  if (!r.promptHasArtDirection || !r.promptHasSubjectFidelity) {
    problems.push('The prompt is missing the style art direction or subject fidelity instructions')
  }
  if (r.n !== 3) problems.push(`Expected n=3 in one request, got n=${r.n}`)
}

/* results page should show the three mocked variations — after a hard reload,
   which proves the session survived */
await goto('/result')
await sleep(1600)
const results = await evaluate(`(() => {
  const txt = document.body.innerText
  return { count: (txt.match(/(\\d+) results?/) || [])[1] ?? '0', imgs: document.querySelectorAll('img').length }
})()`)
notes.push(`result page after reload: ${results.count} results, ${results.imgs} images rendered`)
if (Number(results.count) < 3) problems.push(`Result page shows ${results.count} variations after a reload, expected 3`)
if (results.imgs < 3) problems.push(`Result page rendered ${results.imgs} images, expected 3`)

/* the session must also restore the drawing itself */
await goto('/studio')
await sleep(1400)
const restoredStrokes = await strokeText()
notes.push(`strokes restored after reload: ${restoredStrokes}`)
if (Number(restoredStrokes) < 1) problems.push('The drawing was not restored after a reload')

/* the settings sheet opens from the error banner's "Add API key" */
// Stub first — the environment may hold a real key, and this click must not
// reach the network.
await installApiStub()
await evaluate(`(() => {
  localStorage.removeItem('doodlevelse.imageApi.apiKey')
  return true
})()`)
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Magic Transform/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(1400)
const addKeyClicked = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Add API key/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)
await sleep(700)
const settingsOpen = await evaluate(`!!document.querySelector('[role="dialog"]')`)
notes.push(`"Add API key" button present: ${addKeyClicked}, settings sheet opened: ${settingsOpen}`)
if (addKeyClicked && !settingsOpen) problems.push('The "Add API key" button did not open the settings sheet')

console.log('\n=== NOTES ===')
for (const n of notes) console.log(' •', n)

console.log('\n=== PROBLEMS ===')
if (problems.length === 0) console.log(' none')
else for (const p of [...new Set(problems)]) console.log(' ✗', p)

ws.close()
chrome.kill()
process.exit(problems.length ? 1 : 0)
