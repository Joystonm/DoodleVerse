// Focused regression check for the /result page.
//
//   1. The comparison slider must drag smoothly — the wipe follows the pointer
//      without a React re-render per pointermove, and the original stays
//      pixel-aligned with the artwork instead of being squashed into the
//      clipped area.
//   2. Regenerating with a different style must show the NEW image, not the
//      one left over from the first generation.
//
// The image API is stubbed: the first request answers with solid red
// images, every later request with solid blue. Because each response is a
// distinct 1x1 PNG, the test can tell which generation the comparison view is
// actually showing by reading the <img> src.

import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { deflateSync } from 'node:zlib'

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const BASE = process.env.BASE_URL || 'http://localhost:5173'
const PORT = 9334

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/* ---------- a tiny PNG encoder, so every stub answer is a distinct image ---------- */

const CRC_TABLE = (() => {
  const table = new Int32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  return table
})()

function crc32(buf) {
  let c = -1
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ -1) >>> 0
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body), 0)
  return Buffer.concat([len, body, crc])
}

/** A 1x1 opaque PNG in the given colour, as base64. */
function solidPng(r, g, b) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // truecolour with alpha
  const idat = deflateSync(Buffer.from([0, r, g, b, 255]))
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]).toString('base64')
}

const RED = solidPng(225, 29, 72)
const BLUE = solidPng(37, 99, 235)

/* ---------- chrome + CDP ---------- */

const userDataDir = mkdtempSync(join(tmpdir(), 'dv-result-'))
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
    problems.push(`EXCEPTION: ${d.exception?.description || d.text}`)
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
    const text = msg.params.args.map((a) => a.description ?? a.value).join(' ')
    if (!/favicon|fonts\.googleapis/.test(text)) problems.push(`CONSOLE ERROR: ${text}`)
  }
})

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
  if (r.exceptionDetails) {
    throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  }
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

/* ---------- helpers used inside the page ---------- */

/**
 * The image API stub. The first call answers with red images, every later
 * call with blue ones, so "the comparison is still showing the old image" is
 * a question with an unambiguous answer.
 */
const installApiStub = () =>
  evaluate(`(() => {
    localStorage.setItem('doodlevelse.imageApi.apiKey', 'test-key-123')
    const RED = ${JSON.stringify(RED)}
    const BLUE = ${JSON.stringify(BLUE)}
    window.__calls = 0
    window.__reqs = []
    const real = window.fetch.bind(window)
    window.fetch = async (url, opts = {}) => {
      const u = String(url)
      if (u.includes('api.minimax.io')) {
        const body = JSON.parse(opts.body)
        const n = body.n || 1
        const png = window.__calls === 0 ? RED : BLUE
        window.__calls += 1
        window.__reqs.push({ url: u, n, promptHead: (body.prompt || '').slice(0, 60) })
        const data = Array.from({ length: n }, () => ({ b64_json: png }))
        return new Response(JSON.stringify({ request_id: 'req_test', data }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      return real(url, opts)
    }
    return true
  })()`)

async function drawWave() {
  const b = await evaluate(`(() => {
    const c = [...document.querySelectorAll('canvas')].find(el => el.style.cursor === 'none')
    if (!c) return null
    const r = c.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  })()`)
  if (!b) {
    problems.push('No interactive canvas found on /studio')
    return
  }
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

/** The style name in the badge above the comparison view. */
const badgeText = () =>
  evaluate(`(() => {
    const el = document.querySelector('span.rounded-full.border')
    return el ? el.textContent.trim() : null
  })()`)

/** Everything worth knowing about the comparison slider, read from the DOM. */
const sliderState = () =>
  evaluate(`(() => {
    const root = document.querySelector('[role="slider"]')
    if (!root) return null
    const gen = root.querySelector('img[alt="Transformed"]')
    const orig = root.querySelector('img[alt="Original"]')
    const clipWrap = orig ? orig.parentElement : null
    const cs = getComputedStyle(root)
    const r = root.getBoundingClientRect()
    return {
      pos: cs.getPropertyValue('--pos').trim(),
      ariaNow: root.getAttribute('aria-valuenow'),
      touchAction: cs.touchAction,
      clipPath: clipWrap ? getComputedStyle(clipWrap).clipPath : null,
      genSrc: gen ? gen.getAttribute('src') : null,
      origSrc: orig ? orig.getAttribute('src') : null,
      rect: { x: r.x, y: r.y, w: r.width, h: r.height },
      box: { w: root.clientWidth, h: root.clientHeight },
      origBox: orig ? { w: orig.offsetWidth, h: orig.offsetHeight } : null,
      handleLeft: getComputedStyle(root.querySelectorAll('div')[0] || root).left,
    }
  })()`)

/* ---------- 1. generate on the studio, land on /result ---------- */

console.log('--- generate from the studio ---')
await goto('/studio')
await sleep(900)
await installApiStub()
await drawWave()

const drew = await evaluate(`document.body.innerText.match(/(\\d+) strokes?/)?.[1] ?? '0'`)
if (Number(drew) < 1) problems.push('Could not draw a stroke on /studio')

await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /Magic Transform/.test(x.textContent || ''))
  b?.click()
  return !!b
})()`)

let landed = ''
for (let i = 0; i < 80; i++) {
  await sleep(250)
  landed = await evaluate(`location.pathname`)
  if (landed === '/result') break
}
notes.push(`after Magic Transform the route is ${landed}`)
if (landed !== '/result') problems.push(`Expected to land on /result after generating, got ${landed}`)

await sleep(1200)

/* ---------- 2. the comparison shows the first generation ---------- */

const first = await sliderState()
if (!first) {
  problems.push('No comparison slider rendered on /result')
} else {
  notes.push(`first comparison: ${first.pos} · clip ${first.clipPath} · touch-action ${first.touchAction}`)
  if (!first.genSrc || !first.genSrc.includes(RED)) {
    problems.push('The comparison view does not show the generated (red) image')
  }
  if (!first.origSrc || !first.origSrc.startsWith('data:image/png')) {
    problems.push('The comparison view does not show the original drawing')
  }
  if (first.touchAction !== 'none') {
    problems.push(`The slider does not set touch-action: none (got "${first.touchAction}")`)
  }
  if (!first.clipPath || first.clipPath === 'none') {
    problems.push('The original is not revealed through a clip path')
  }
  // The original must fill the whole frame, not be squeezed into the clipped
  // area — that squeeze is what made the wipe look wrong.
  if (first.origBox && (first.origBox.w !== first.box.w || first.origBox.h !== first.box.h)) {
    problems.push(
      `The original image is not pixel-aligned with the frame (${first.origBox.w}x${first.origBox.h} in ${first.box.w}x${first.box.h})`,
    )
  }
  const firstBadge = await badgeText()
  notes.push(`first comparison badge: ${firstBadge}`)
  if (firstBadge !== '3D Cartoon') {
    problems.push(`The comparison badge reads "${firstBadge}", expected "3D Cartoon"`)
  }
}

/* ---------- 3. the drag is smooth ---------- */

console.log('--- comparison slider drag ---')
await evaluate(`(() => {
  document.querySelector('[role="slider"]')?.scrollIntoView({ block: 'center' })
  return true
})()`)
await sleep(400)

const before = await sliderState()
const y = before.rect.y + before.rect.h / 2
const xAt = (pct) => before.rect.x + (before.rect.w * pct) / 100

await cdp.send('Input.dispatchMouseEvent', { type: 'mousePressed', x: xAt(20), y, button: 'left', buttons: 1, clickCount: 1, pointerType: 'mouse' }, S)
await sleep(60)

// A fast drag — the kind that used to lag behind the pointer.
for (const pct of [30, 40, 50, 60, 70, 78]) {
  await cdp.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: xAt(pct), y, button: 'left', buttons: 1, pointerType: 'mouse' }, S)
}
await sleep(120)

const during = await sliderState()
notes.push(
  `mid-drag: --pos ${during.pos} · aria-valuenow ${during.ariaNow} (was ${before.ariaNow}) · clip ${during.clipPath}`,
)

if (!during.pos.endsWith('%')) problems.push('The slider position is not driven by a CSS variable')
const posPct = Number.parseFloat(during.pos)
if (!(posPct > 70 && posPct <= 80)) {
  problems.push(`The wipe did not follow the pointer (--pos is "${during.pos}", expected ~78%)`)
}
// The handle must track the pointer while the drag is still running.
if (during.ariaNow !== before.ariaNow) {
  problems.push(
    `The slider re-renders React state on every pointermove (aria-valuenow changed to ${during.ariaNow} mid-drag)`,
  )
}

await cdp.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: xAt(78), y, button: 'left', buttons: 0, clickCount: 1, pointerType: 'mouse' }, S)
await sleep(300)

const after = await sliderState()
notes.push(`after release: --pos ${after.pos} · aria-valuenow ${after.ariaNow}`)
if (Number.parseFloat(after.pos) < 70) problems.push('The slider snapped back after the drag')
if (Number(after.ariaNow) < 70) problems.push('The committed position does not match the drag')

// Keyboard control has to work too — it is a visible affordance.
await evaluate(`(() => {
  const el = document.querySelector('[role="slider"]')
  el?.focus()
  return document.activeElement === el
})()`)
for (const key of ['ArrowRight', 'ArrowRight']) {
  await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key, code: key, windowsVirtualKeyCode: key === 'ArrowRight' ? 39 : 39 }, S)
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key, code: key, windowsVirtualKeyCode: 39 }, S)
  await sleep(80)
}
await sleep(200)
const afterKeys = await sliderState()
notes.push(`after two ArrowRight presses: --pos ${afterKeys.pos} · aria-valuenow ${afterKeys.ariaNow}`)
if (Number(afterKeys.ariaNow) !== Number(after.ariaNow) + 4) {
  problems.push(
    `Arrow keys do not move the handle (aria-valuenow ${after.ariaNow} → ${afterKeys.ariaNow}, expected +4)`,
  )
}

/* ---------- 4. regenerate with a different style ---------- */

console.log('--- regenerate in a different style ---')
const picked = await evaluate(`(() => {
  const b = document.querySelector('button[title="Anime"]')
  if (!b) return false
  b.click()
  return true
})()`)
await sleep(500)
if (!picked) problems.push('Could not find the Anime style in the result page style picker')

const regenLabel = await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Regenerate in/.test((x.textContent || '').trim()))
  return b ? b.textContent.trim() : null
})()`)
notes.push(`regenerate button reads: ${regenLabel}`)
if (!regenLabel || !/Anime/.test(regenLabel)) {
  problems.push(`The regenerate button did not follow the selected style (reads "${regenLabel}")`)
}

const callsBefore = await evaluate(`window.__calls`)
await evaluate(`(() => {
  const b = [...document.querySelectorAll('button')].find(x => /^Regenerate in/.test((x.textContent || '').trim()))
  b?.click()
  return !!b
})()`)

// Wait for the new result to arrive and for the comparison to follow it.
let regenerated = null
for (let i = 0; i < 100; i++) {
  await sleep(300)
  const s = await sliderState()
  if (s && s.genSrc && s.genSrc.includes(BLUE)) {
    regenerated = s
    break
  }
}
const callsAfter = await evaluate(`window.__calls`)

if (!regenerated) {
  problems.push('Regenerating in a different style did not update the comparison view')
} else {
  const badge = await badgeText()
  notes.push(
    `after regenerate: comparison shows the new image · badge "${badge}" · --pos ${regenerated.pos}`,
  )
  if (!regenerated.genSrc.includes(BLUE)) problems.push('The comparison still shows the old image')
  if (regenerated.genSrc.includes(RED)) problems.push('The comparison still shows the old image')
  if (badge !== 'Anime') {
    problems.push(`The comparison badge did not follow the new result (reads "${badge}", expected "Anime")`)
  }
}

if (callsAfter !== callsBefore + 1) {
  problems.push(`Regeneration made ${callsAfter - callsBefore} API calls, expected exactly 1`)
}

const gallery = await evaluate(`(() => {
  const txt = document.body.innerText
  const comparing = [...document.querySelectorAll('span')].some(s => s.textContent.trim() === 'Comparing')
  const animeTile = [...document.querySelectorAll('img')].some(i => (i.getAttribute('alt') || '').includes('Anime'))
  return { comparing, animeTile, results: (txt.match(/(\\d+) results?/) || [])[1] ?? '0' }
})()`)
notes.push(`gallery after regenerate: ${JSON.stringify(gallery)}`)
if (Number(gallery.results) !== 4) problems.push(`Expected 4 results after regenerating, got ${gallery.results}`)
if (!gallery.animeTile) problems.push('The Anime interpretation is missing from the results grid')
if (!gallery.comparing) problems.push('The newest result is not marked as the one being compared')

/* ---------- report ---------- */

console.log('\n--- notes ---')
for (const n of notes) console.log('  · ' + n)
if (problems.length) {
  console.log('\n--- problems ---')
  for (const p of problems) console.log('  !! ' + p)
} else {
  console.log('\nAll checks passed.')
}

ws.close()
chrome.kill()
process.exit(problems.length ? 1 : 0)
