/**
 * The ten canvas environments.
 *
 * Each theme owns a procedural texture generator. The exact same generator
 * powers the small preview card on the selector screen and the full-size
 * surface in the studio, so what you pick is precisely what you draw on.
 */

import type { CanvasTheme, ThemeId } from '../types'
import { mulberry32, rand, randInt } from '../lib/rng'
import {
  agedEdges,
  fibers,
  grain,
  halftone,
  linearGradient,
  makeCanvas,
  mixColors,
  newsprintColumns,
  vignette,
  wash,
  withAlpha,
} from '../lib/textures'

/* ------------------------------------------------------------------ */
/* A. Vintage Parchment                                                */
/* ------------------------------------------------------------------ */
const parchment: CanvasTheme = {
  id: 'parchment',
  name: 'Vintage Parchment',
  tagline: 'Aged cream paper, sepia ink',
  description:
    'Antique laid paper with mottled foxing, hairline fibres and darkening at the edges. Made for sepia ink, quill and graphite.',
  family: 'paper',
  tone: 'light',
  palette: ['#3b2a17', '#6b4a22', '#9a7238', '#c2a15f', '#2b3a52', '#7a2e2e'],
  defaultColor: '#3b2a17',
  suggestedTools: ['pencil', 'pen', 'brush', 'eraser'],
  options: [
    {
      id: 'wear',
      label: 'Age',
      values: [
        { value: 'worn', label: 'Worn' },
        { value: 'pristine', label: 'Pristine' },
      ],
      defaultValue: 'worn',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#e8dbba'
    ctx.fillRect(0, 0, w, h)

    // Uneven pulp density.
    for (let i = 0; i < 20; i++) {
      wash(
        ctx,
        rand(rng, -w * 0.1, w * 1.1),
        rand(rng, -h * 0.1, h * 1.1),
        rand(rng, minDim * 0.18, minDim * 0.55),
        '#bfa067',
        rand(rng, 0.035, 0.1),
        'multiply',
      )
    }
    for (let i = 0; i < 8; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.2, minDim * 0.45), '#f6ecd2', rand(rng, 0.1, 0.22))
    }

    // Laid lines from the paper mould.
    ctx.save()
    ctx.globalAlpha = 0.05
    ctx.strokeStyle = '#a8895a'
    ctx.lineWidth = 1
    for (let y = 0; y < h; y += Math.max(6, h / 90)) {
      ctx.beginPath()
      ctx.moveTo(0, y + rand(rng, -1, 1))
      ctx.lineTo(w, y + rand(rng, -1, 1))
      ctx.stroke()
    }
    ctx.restore()

    fibers(ctx, w, h, seed + 3, { count: Math.round((w * h) / 5200), color: '#8b7355', alpha: 0.07, len: minDim * 0.07 })
    grain(ctx, w, h, { scale: 1.6, alpha: 0.17, seed: seed + 11, contrast: 0.8, mode: 'multiply' })

    if (options.wear !== 'pristine') {
      agedEdges(ctx, w, h, seed + 21, '#6f4d1e', 30, 0.075)
      vignette(ctx, w, h, { color: '#6b4a1f', strength: 0.34, inner: 0.42, outer: 1.02 })
    } else {
      vignette(ctx, w, h, { color: '#7a5c2c', strength: 0.14, inner: 0.6, outer: 1.05 })
    }
  },
}

/* ------------------------------------------------------------------ */
/* B. Cartoon World                                                     */
/* ------------------------------------------------------------------ */
const cartoon: CanvasTheme = {
  id: 'cartoon',
  name: 'Cartoon World',
  tagline: 'Playful sketchbook, bright crayons',
  description:
    'A cheerful sketchbook page with candy-coloured blobs, crayon squiggles and confetti. The most forgiving surface for bold, silly drawing.',
  family: 'paper',
  tone: 'light',
  palette: ['#ff5d73', '#ffb020', '#ffd93d', '#4ecdc4', '#4d96ff', '#9b5de5', '#1f2937'],
  defaultColor: '#ff5d73',
  suggestedTools: ['marker', 'brush', 'spray', 'pen'],
  options: [
    {
      id: 'confetti',
      label: 'Confetti',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#fffaf0'
    ctx.fillRect(0, 0, w, h)

    // Big soft colour fields.
    const blobs = ['#bfe6ff', '#ffd6c7', '#d8f5c8', '#ffeeb0', '#e6d9ff', '#c9f2ef']
    for (let i = 0; i < 12; i++) {
      wash(
        ctx,
        rand(rng, 0, w),
        rand(rng, 0, h),
        rand(rng, minDim * 0.16, minDim * 0.42),
        blobs[i % blobs.length],
        rand(rng, 0.22, 0.42),
      )
    }

    // Crayon squiggles.
    const squiggleColors = ['#ff8fab', '#4d96ff', '#ffb020', '#4ecdc4', '#9b5de5']
    for (let i = 0; i < 26; i++) {
      ctx.save()
      ctx.strokeStyle = withAlpha(squiggleColors[i % squiggleColors.length], rand(rng, 0.1, 0.24))
      ctx.lineWidth = rand(rng, 3, 9)
      ctx.lineCap = 'round'
      const x0 = rand(rng, -w * 0.1, w)
      const y0 = rand(rng, 0, h)
      const len = rand(rng, minDim * 0.15, minDim * 0.5)
      const amp = rand(rng, 6, 22)
      ctx.beginPath()
      ctx.moveTo(x0, y0)
      for (let t = 0; t <= 1; t += 0.04) {
        ctx.lineTo(x0 + len * t, y0 + Math.sin(t * Math.PI * 6 + i) * amp)
      }
      ctx.stroke()
      ctx.restore()
    }

    if (options.confetti !== 'off') {
      // Confetti dots.
      for (let i = 0; i < Math.round((w * h) / 5200); i++) {
        ctx.save()
        ctx.fillStyle = withAlpha(squiggleColors[i % squiggleColors.length], rand(rng, 0.2, 0.5))
        const x = rand(rng, 0, w)
        const y = rand(rng, 0, h)
        const r = rand(rng, 2.5, 6)
        ctx.beginPath()
        if (rng() > 0.5) {
          ctx.arc(x, y, r, 0, Math.PI * 2)
        } else {
          ctx.fillRect(x, y, r * 2, r * 2)
        }
        ctx.fill()
        ctx.restore()
      }
    }

    grain(ctx, w, h, { scale: 2, alpha: 0.07, seed: seed + 5, contrast: 0.5 })
    vignette(ctx, w, h, { color: '#c9a97a', strength: 0.16, inner: 0.55, outer: 1.05 })
  },
}

/* ------------------------------------------------------------------ */
/* C. Watercolor Studio                                                */
/* ------------------------------------------------------------------ */
const watercolor: CanvasTheme = {
  id: 'watercolor',
  name: 'Watercolor Studio',
  tagline: 'Cold-press paper, soft washes',
  description:
    'T textured cotton paper with a pale wash already soaking into it. Pigment blooms and granulates the way real watercolour does.',
  family: 'paper',
  tone: 'light',
  palette: ['#2f4858', '#33658a', '#86bbd8', '#b5651d', '#c2453b', '#5b8c5a', '#3b3b58'],
  defaultColor: '#33658a',
  suggestedTools: ['watercolor', 'brush', 'pencil', 'eraser'],
  options: [
    {
      id: 'paper',
      label: 'Paper',
      values: [
        { value: 'cold', label: 'Cold press' },
        { value: 'hot', label: 'Hot press' },
      ],
      defaultValue: 'cold',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#fbfaf6'
    ctx.fillRect(0, 0, w, h)

    // Washes bleeding in from the edges.
    const pigments = ['#f7cfc4', '#c9dcf2', '#d8e9c4', '#e7d6f0', '#f6e6bd']
    for (let i = 0; i < 14; i++) {
      const edge = randInt(rng, 0, 3)
      const x = edge === 0 ? rand(rng, 0, w) : edge === 1 ? rand(rng, 0, w) : edge === 2 ? rand(rng, 0, w * 0.16) : rand(rng, w * 0.84, w)
      const y = edge === 0 ? rand(rng, 0, h * 0.16) : edge === 1 ? rand(rng, h * 0.84, h) : rand(rng, 0, h)
      wash(ctx, x, y, rand(rng, minDim * 0.2, minDim * 0.5), pigments[i % pigments.length], rand(rng, 0.12, 0.26), 'multiply')
    }
    // A couple of pale blooms in the middle.
    for (let i = 0; i < 5; i++) {
      wash(ctx, rand(rng, w * 0.2, w * 0.8), rand(rng, h * 0.2, h * 0.8), rand(rng, minDim * 0.1, minDim * 0.28), pigments[i % pigments.length], rand(rng, 0.06, 0.13), 'multiply')
    }

    // Paper tooth.
    const toothScale = options.paper === 'hot' ? 3.2 : 1.15
    grain(ctx, w, h, { scale: toothScale, alpha: options.paper === 'hot' ? 0.06 : 0.13, seed: seed + 9, contrast: options.paper === 'hot' ? 0.5 : 1, mode: 'multiply' })

    // Deckle edge.
    ctx.save()
    ctx.strokeStyle = withAlpha('#d9d2c2', 0.55)
    ctx.lineWidth = Math.max(2, minDim * 0.006)
    ctx.setLineDash([minDim * 0.02, minDim * 0.014])
    ctx.strokeRect(ctx.lineWidth, ctx.lineWidth, w - ctx.lineWidth * 2, h - ctx.lineWidth * 2)
    ctx.restore()
  },
}

/* ------------------------------------------------------------------ */
/* D. Old Newspaper                                                     */
/* ------------------------------------------------------------------ */
const newspaper: CanvasTheme = {
  id: 'newspaper',
  name: 'Old Newspaper',
  tagline: 'Yellowed newsprint, black ink',
  description:
    'A 1930s broadsheet page: four columns of justified type, foxed paper and the faint smell of ink. Charcoal and pen only.',
  family: 'paper',
  tone: 'light',
  palette: ['#1c1a16', '#3d3830', '#5c564a', '#7d766a', '#2a2f3a', '#4a3b2a'],
  defaultColor: '#1c1a16',
  suggestedTools: ['pencil', 'pen', 'marker', 'eraser'],
  options: [
    {
      id: 'columns',
      label: 'Columns',
      values: [
        { value: '4', label: 'Four' },
        { value: '6', label: 'Six' },
      ],
      defaultValue: '4',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#e9e2ca'
    ctx.fillRect(0, 0, w, h)

    for (let i = 0; i < 12; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.2, minDim * 0.6), '#cbbd90', rand(rng, 0.05, 0.12), 'multiply')
    }

    newsprintColumns(ctx, w, h, seed, { columns: Number(options.columns ?? '4'), top: 0.09, color: '#2c2a24', alpha: 0.52 })

    // Column rules.
    const columns = Number(options.columns ?? '4')
    const margin = w * 0.06
    const gutter = w * 0.025
    const colWidth = (w - margin * 2 - gutter * (columns - 1)) / columns
    ctx.save()
    ctx.strokeStyle = withAlpha('#4a463c', 0.28)
    ctx.lineWidth = 1
    for (let c = 1; c < columns; c++) {
      const x = margin + c * (colWidth + gutter) - gutter / 2
      ctx.beginPath()
      ctx.moveTo(x, h * 0.09)
      ctx.lineTo(x, h * 0.93)
      ctx.stroke()
    }
    ctx.restore()

    // Masthead rule.
    ctx.save()
    ctx.fillStyle = withAlpha('#2c2a24', 0.55)
    ctx.fillRect(margin, h * 0.055, w - margin * 2, Math.max(1, h * 0.004))
    ctx.restore()

    grain(ctx, w, h, { scale: 1.4, alpha: 0.2, seed: seed + 13, contrast: 0.9, mode: 'multiply' })
    agedEdges(ctx, w, h, seed + 31, '#8a6b2c', 22, 0.09)
    vignette(ctx, w, h, { color: '#7c6330', strength: 0.3, inner: 0.45, outer: 1.02 })
  },
}

/* ------------------------------------------------------------------ */
/* E. Pixel Art                                                        */
/* ------------------------------------------------------------------ */
const pixel: CanvasTheme = {
  id: 'pixel',
  name: 'Pixel Art',
  tagline: 'Strict grid, chunky squares',
  description:
    'A low-resolution grid where every stroke lands on a whole pixel. Pair it with the square brush for crisp sprite work.',
  family: 'digital',
  tone: 'light',
  palette: ['#1b2838', '#3f51b5', '#2196f3', '#00bcd4', '#4caf50', '#ffeb3b', '#f44336', '#ffffff'],
  defaultColor: '#1b2838',
  suggestedTools: ['pixel', 'pen', 'eraser'],
  options: [
    {
      id: 'grid',
      label: 'Grid',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    ctx.fillStyle = '#eef1f6'
    ctx.fillRect(0, 0, w, h)

    // Soft sky gradient.
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [
      [0, 'rgba(190,225,255,0.85)'],
      [0.55, 'rgba(238,241,246,0)'],
    ])
    ctx.fillRect(0, 0, w, h)

    if (options.grid !== 'off') {
      const cell = Math.max(8, Math.round(Math.min(w, h) / 28))
      ctx.save()
      ctx.strokeStyle = 'rgba(120,140,170,0.28)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = 0; x <= w; x += cell) {
        ctx.moveTo(Math.floor(x) + 0.5, 0)
        ctx.lineTo(Math.floor(x) + 0.5, h)
      }
      for (let y = 0; y <= h; y += cell) {
        ctx.moveTo(0, Math.floor(y) + 0.5)
        ctx.lineTo(w, Math.floor(y) + 0.5)
      }
      ctx.stroke()
      ctx.restore()
    }

    // Palette swatch strip in the corner — a nod to a real pixel palette.
    const cell = Math.max(8, Math.round(Math.min(w, h) / 28))
    const swatches = ['#1b2838', '#3f51b5', '#2196f3', '#00bcd4', '#4caf50', '#ffeb3b', '#f44336', '#ecf0f1']
    const cols = 4
    const rows = 2
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = withAlpha(swatches[r * cols + c], 0.14)
        ctx.fillRect(cell * 0.5 + c * cell, cell * 0.5 + r * cell, cell - 1, cell - 1)
      }
    }

    grain(ctx, w, h, { scale: 2, alpha: 0.05, seed: seed + 17, contrast: 0.4 })
    vignette(ctx, w, h, { color: '#5b6b85', strength: 0.14, inner: 0.6, outer: 1.05 })
    void rng
  },
}

/* ------------------------------------------------------------------ */
/* F. Blueprint                                                        */
/* ------------------------------------------------------------------ */
const blueprint: CanvasTheme = {
  id: 'blueprint',
  name: 'Blueprint',
  tagline: 'Engineering grid, white ink',
  description:
    'Cyanotype blue with a fine drafting grid, dimension ticks and a title block. Everything is drawn in white technical ink.',
  family: 'paper',
  tone: 'dark',
  palette: ['#ffffff', '#cfe8ff', '#8fd3ff', '#ffe08a', '#ff9f9f', '#b9f6ca'],
  defaultColor: '#ffffff',
  suggestedTools: ['pen', 'pencil', 'line', 'rect', 'circle'],
  options: [
    {
      id: 'grid',
      label: 'Grid',
      values: [
        { value: 'fine', label: 'Fine' },
        { value: 'standard', label: 'Standard' },
      ],
      defaultValue: 'fine',
    },
    {
      id: 'annotations',
      label: 'Annotations',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#11406f'
    ctx.fillRect(0, 0, w, h)

    // Paper unevenness.
    for (let i = 0; i < 10; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.2, minDim * 0.6), '#0d3360', rand(rng, 0.1, 0.22), 'multiply')
    }

    const minor = options.grid === 'standard' ? Math.max(14, Math.round(minDim / 26)) : Math.max(9, Math.round(minDim / 44))
    const major = minor * 6

    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.075)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= w; x += minor) {
      ctx.moveTo(Math.floor(x) + 0.5, 0)
      ctx.lineTo(Math.floor(x) + 0.5, h)
    }
    for (let y = 0; y <= h; y += minor) {
      ctx.moveTo(0, Math.floor(y) + 0.5)
      ctx.lineTo(w, Math.floor(y) + 0.5)
    }
    ctx.stroke()

    ctx.strokeStyle = 'rgba(255,255,255,0.2)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    for (let x = 0; x <= w; x += major) {
      ctx.moveTo(Math.floor(x) + 0.5, 0)
      ctx.lineTo(Math.floor(x) + 0.5, h)
    }
    for (let y = 0; y <= h; y += major) {
      ctx.moveTo(0, Math.floor(y) + 0.5)
      ctx.lineTo(w, Math.floor(y) + 0.5)
    }
    ctx.stroke()
    ctx.restore()

    // Drafting crosshair ticks.
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.4)'
    ctx.lineWidth = 1
    const t = major * 0.18
    ctx.beginPath()
    for (let x = 0; x <= w; x += major) {
      for (let y = 0; y <= h; y += major) {
        ctx.moveTo(x - t, y)
        ctx.lineTo(x + t, y)
        ctx.moveTo(x, y - t)
        ctx.lineTo(x, y + t)
      }
    }
    ctx.stroke()
    ctx.restore()

    if (options.annotations !== 'off') {
      // Title block bottom-right.
      const bw = Math.min(w * 0.3, 320)
      const bh = Math.min(h * 0.16, 110)
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 1.5
      ctx.strokeRect(w - bw - minDim * 0.03, h - bh - minDim * 0.03, bw, bh)
      ctx.beginPath()
      ctx.moveTo(w - bw - minDim * 0.03, h - bh * 0.55 - minDim * 0.03)
      ctx.lineTo(w - minDim * 0.03, h - bh * 0.55 - minDim * 0.03)
      ctx.moveTo(w - bw * 0.55 - minDim * 0.03, h - bh - minDim * 0.03)
      ctx.lineTo(w - bw * 0.55 - minDim * 0.03, h - minDim * 0.03)
      ctx.stroke()
      ctx.restore()

      // Dimension line along the top.
      ctx.save()
      ctx.strokeStyle = 'rgba(255,255,255,0.32)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(minDim * 0.04, minDim * 0.05)
      ctx.lineTo(w - minDim * 0.04, minDim * 0.05)
      ctx.moveTo(minDim * 0.04, minDim * 0.04)
      ctx.lineTo(minDim * 0.04, minDim * 0.06)
      ctx.moveTo(w - minDim * 0.04, minDim * 0.04)
      ctx.lineTo(w - minDim * 0.04, minDim * 0.06)
      ctx.stroke()
      ctx.restore()
    }

    grain(ctx, w, h, { scale: 1.8, alpha: 0.08, seed: seed + 19, contrast: 0.6 })
    vignette(ctx, w, h, { color: '#04162e', strength: 0.42, inner: 0.4, outer: 1.05 })
  },
}

/* ------------------------------------------------------------------ */
/* G. Futuristic Digital Canvas                                        */
/* ------------------------------------------------------------------ */
const digital: CanvasTheme = {
  id: 'digital',
  name: 'Futuristic Digital',
  tagline: 'Neon grid, glowing strokes',
  description:
    'A modern drawing tablet surface with a faint neon lattice and scanlines. Comes in a dark variant and a clean light variant.',
  family: 'digital',
  tone: 'dark',
  palette: ['#22d3ee', '#f472b6', '#a78bfa', '#34d399', '#fbbf24', '#f8fafc'],
  defaultColor: '#22d3ee',
  suggestedTools: ['brush', 'marker', 'spray', 'pen'],
  options: [
    {
      id: 'variant',
      label: 'Variant',
      values: [
        { value: 'dark', label: 'Dark' },
        { value: 'light', label: 'Light' },
      ],
      defaultValue: 'dark',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    const dark = options.variant !== 'light'

    ctx.fillStyle = dark ? '#070b13' : '#f4f6fb'
    ctx.fillRect(0, 0, w, h)

    // Ambient glow.
    wash(ctx, w * 0.5, h * 0.42, minDim * 0.75, dark ? '#0b3a54' : '#cfe4ff', dark ? 0.5 : 0.65)
    wash(ctx, w * 0.18, h * 0.82, minDim * 0.5, dark ? '#3a1247' : '#f0d9ff', dark ? 0.34 : 0.45)

    const minor = Math.max(12, Math.round(minDim / 34))
    const major = minor * 4

    ctx.save()
    ctx.strokeStyle = dark ? 'rgba(34,211,238,0.13)' : 'rgba(90,110,150,0.16)'
    ctx.lineWidth = 1
    ctx.beginPath()
    for (let x = 0; x <= w; x += minor) {
      ctx.moveTo(Math.floor(x) + 0.5, 0)
      ctx.lineTo(Math.floor(x) + 0.5, h)
    }
    for (let y = 0; y <= h; y += minor) {
      ctx.moveTo(0, Math.floor(y) + 0.5)
      ctx.lineTo(w, Math.floor(y) + 0.5)
    }
    ctx.stroke()

    ctx.strokeStyle = dark ? 'rgba(244,114,182,0.22)' : 'rgba(120,90,170,0.18)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    for (let x = 0; x <= w; x += major) {
      ctx.moveTo(Math.floor(x) + 0.5, 0)
      ctx.lineTo(Math.floor(x) + 0.5, h)
    }
    for (let y = 0; y <= h; y += major) {
      ctx.moveTo(0, Math.floor(y) + 0.5)
      ctx.lineTo(w, Math.floor(y) + 0.5)
    }
    ctx.stroke()
    ctx.restore()

    // Scanlines.
    ctx.save()
    ctx.globalAlpha = dark ? 0.16 : 0.06
    ctx.fillStyle = dark ? '#000000' : '#5a6a90'
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1)
    ctx.restore()

    // Corner data ticks.
    ctx.save()
    ctx.strokeStyle = dark ? 'rgba(34,211,238,0.5)' : 'rgba(70,90,140,0.4)'
    ctx.lineWidth = 2
    const len = minDim * 0.05
    const pad = minDim * 0.025
    ctx.beginPath()
    ctx.moveTo(pad, pad + len)
    ctx.lineTo(pad, pad)
    ctx.lineTo(pad + len, pad)
    ctx.moveTo(w - pad - len, pad)
    ctx.lineTo(w - pad, pad)
    ctx.lineTo(w - pad, pad + len)
    ctx.moveTo(pad, h - pad - len)
    ctx.lineTo(pad, h - pad)
    ctx.lineTo(pad + len, h - pad)
    ctx.moveTo(w - pad - len, h - pad)
    ctx.lineTo(w - pad, h - pad)
    ctx.lineTo(w - pad, h - pad - len)
    ctx.stroke()
    ctx.restore()

    grain(ctx, w, h, { scale: 2, alpha: dark ? 0.06 : 0.05, seed: seed + 23, contrast: 0.5 })
    vignette(ctx, w, h, { color: dark ? '#000000' : '#8fa2c4', strength: dark ? 0.5 : 0.18, inner: 0.45, outer: 1.05 })
    void rng
  },
}

/* ------------------------------------------------------------------ */
/* H. Chalkboard                                                        */
/* ------------------------------------------------------------------ */
const chalkboard: CanvasTheme = {
  id: 'chalkboard',
  name: 'Chalkboard',
  tagline: 'Slate green, dusty chalk',
  description:
    'A well-used slate board with chalk dust smeared into the corners and old scratches underneath. White, yellow, pink and green chalk.',
  family: 'board',
  tone: 'dark',
  palette: ['#ffffff', '#ffe66d', '#ff8fb1', '#a8e6a1', '#7fd4ff', '#f4f1de'],
  defaultColor: '#ffffff',
  suggestedTools: ['chalk', 'pen', 'brush', 'eraser'],
  options: [
    {
      id: 'dust',
      label: 'Chalk dust',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#2b3a34'
    ctx.fillRect(0, 0, w, h)

    // Uneven slate.
    for (let i = 0; i < 14; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.15, minDim * 0.55), rand(rng, 0, 0.5) > 0.5 ? '#20302a' : '#3a4d45', rand(rng, 0.12, 0.28), 'multiply')
    }

    // Old scratches from previous lessons.
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.045)'
    ctx.lineWidth = 1
    for (let i = 0; i < 90; i++) {
      const x = rand(rng, 0, w)
      const y = rand(rng, 0, h)
      const a = rand(rng, -0.35, 0.35)
      const l = rand(rng, minDim * 0.05, minDim * 0.45)
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l)
      ctx.stroke()
    }
    ctx.restore()

    if (options.dust !== 'off') {
      // Chalk dust smears.
      for (let i = 0; i < 16; i++) {
        wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.1, minDim * 0.36), '#eef4ee', rand(rng, 0.02, 0.06))
      }
      // Chalk residue specks.
      for (let i = 0; i < Math.round((w * h) / 3400); i++) {
        ctx.fillStyle = withAlpha('#ffffff', rand(rng, 0.05, 0.22))
        const r = rand(rng, 0.5, 1.9)
        ctx.beginPath()
        ctx.arc(rand(rng, 0, w), rand(rng, 0, h), r, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    grain(ctx, w, h, { scale: 1.7, alpha: 0.14, seed: seed + 29, contrast: 0.9, mode: 'overlay' })
    vignette(ctx, w, h, { color: '#0b1310', strength: 0.45, inner: 0.4, outer: 1.04 })
  },
}

/* ------------------------------------------------------------------ */
/* I. Comic Book Canvas                                                */
/* ------------------------------------------------------------------ */
const comic: CanvasTheme = {
  id: 'comic',
  name: 'Comic Book',
  tagline: 'Halftone dots, bold ink',
  description:
    'Comic newsprint with Ben-Day dot panels and heavy black gutters. Built for inking, speech bubbles and over-the-top sound effects.',
  family: 'paper',
  tone: 'light',
  palette: ['#111111', '#e63946', '#1d3557', '#f1faee', '#ffb703', '#ff006e', '#fb8500'],
  defaultColor: '#111111',
  suggestedTools: ['pen', 'marker', 'brush', 'spray'],
  options: [
    {
      id: 'halftone',
      label: 'Halftone',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const rng = mulberry32(seed)
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#f7f0dd'
    ctx.fillRect(0, 0, w, h)

    for (let i = 0; i < 10; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.2, minDim * 0.55), '#d9c9a2', rand(rng, 0.04, 0.1), 'multiply')
    }

    if (options.halftone !== 'off') {
      const spots: [number, number, number, number, string, number][] = [
        [0, 0, w * 0.34, h * 0.3, '#e63946', 0.3],
        [w * 0.66, 0, w * 0.34, h * 0.42, '#1d3557', 0.26],
        [0, h * 0.68, w * 0.42, h * 0.32, '#ffb703', 0.28],
        [w * 0.58, h * 0.6, w * 0.42, h * 0.4, '#ff006e', 0.22],
      ]
      for (const [x, y, sw, sh, color, alpha] of spots) {
        halftone(ctx, x, y, sw, sh, {
          spacing: Math.max(6, minDim / 90),
          radius: Math.max(1.4, minDim / 190),
          color,
          alpha,
          seed: seed + Math.round(x),
        })
      }
    }

    // Panel gutters.
    ctx.save()
    ctx.strokeStyle = 'rgba(17,17,17,0.86)'
    ctx.lineWidth = Math.max(3, minDim * 0.009)
    ctx.strokeRect(ctx.lineWidth / 2, ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth)
    ctx.restore()

    grain(ctx, w, h, { scale: 1.5, alpha: 0.15, seed: seed + 37, contrast: 0.85, mode: 'multiply' })
    agedEdges(ctx, w, h, seed + 41, '#7a5a2a', 20, 0.08)
    vignette(ctx, w, h, { color: '#6a5326', strength: 0.26, inner: 0.5, outer: 1.03 })
  },
}

/* ------------------------------------------------------------------ */
/* J. Minimal Whiteboard                                               */
/* ------------------------------------------------------------------ */
const whiteboard: CanvasTheme = {
  id: 'whiteboard',
  name: 'Minimal Whiteboard',
  tagline: 'Clean white, nothing in the way',
  description:
    'A pristine white surface with an optional whisper-faint grid. No texture, no distraction — just you and the line.',
  family: 'board',
  tone: 'light',
  palette: ['#111827', '#374151', '#6b7280', '#9ca3af', '#dc2626', '#2563eb', '#16a34a'],
  defaultColor: '#111827',
  suggestedTools: ['pen', 'pencil', 'marker', 'eraser', 'line', 'rect', 'circle'],
  options: [
    {
      id: 'grid',
      label: 'Grid',
      values: [
        { value: 'on', label: 'On' },
        { value: 'off', label: 'Off' },
      ],
      defaultValue: 'on',
    },
  ],
  render(ctx, w, h, { options, seed }) {
    const minDim = Math.min(w, h)
    ctx.fillStyle = '#fdfdfc'
    ctx.fillRect(0, 0, w, h)

    if (options.grid !== 'off') {
      const cell = Math.max(16, Math.round(minDim / 22))
      ctx.save()
      ctx.strokeStyle = 'rgba(120,132,150,0.13)'
      ctx.lineWidth = 1
      ctx.beginPath()
      for (let x = cell; x < w; x += cell) {
        ctx.moveTo(Math.floor(x) + 0.5, 0)
        ctx.lineTo(Math.floor(x) + 0.5, h)
      }
      for (let y = cell; y < h; y += cell) {
        ctx.moveTo(0, Math.floor(y) + 0.5)
        ctx.lineTo(w, Math.floor(y) + 0.5)
      }
      ctx.stroke()
      ctx.restore()
    }

    // Barely-there old marker ghosting.
    const rng = mulberry32(seed + 51)
    for (let i = 0; i < 6; i++) {
      wash(ctx, rand(rng, 0, w), rand(rng, 0, h), rand(rng, minDim * 0.08, minDim * 0.22), '#dfe4ec', rand(rng, 0.12, 0.3))
    }

    grain(ctx, w, h, { scale: 2.4, alpha: 0.035, seed: seed + 53, contrast: 0.35 })
    vignette(ctx, w, h, { color: '#c3ccd9', strength: 0.13, inner: 0.62, outer: 1.06 })
  },
}

/* ------------------------------------------------------------------ */

export const CANVAS_THEMES: CanvasTheme[] = [
  parchment,
  cartoon,
  watercolor,
  newspaper,
  pixel,
  blueprint,
  digital,
  chalkboard,
  comic,
  whiteboard,
]

export const THEME_BY_ID: Record<ThemeId, CanvasTheme> = CANVAS_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t
    return acc
  },
  {} as Record<ThemeId, CanvasTheme>,
)

export function getTheme(id: ThemeId): CanvasTheme {
  return THEME_BY_ID[id] ?? parchment
}

/** Default option values for a theme. */
export function defaultOptions(theme: CanvasTheme): Record<string, string> {
  const out: Record<string, string> = {}
  for (const opt of theme.options) out[opt.id] = opt.defaultValue
  return out
}

/**
 * Render a theme texture into an arbitrary canvas — used for both the
 * selector previews and the live studio surface.
 */
export function renderThemeToCanvas(
  canvas: HTMLCanvasElement,
  theme: CanvasTheme,
  w: number,
  h: number,
  options: Record<string, string>,
  seed = 1337,
): void {
  canvas.width = Math.max(1, Math.round(w))
  canvas.height = Math.max(1, Math.round(h))
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  theme.render(ctx, canvas.width, canvas.height, { options, seed })
}

/** Small standalone preview used by the selector grid. */
export function makeThemePreview(theme: CanvasTheme, w: number, h: number): HTMLCanvasElement {
  const canvas = makeCanvas(w, h)
  renderThemeToCanvas(canvas, theme, w, h, defaultOptions(theme), 1337)
  return canvas
}

export { mixColors }
