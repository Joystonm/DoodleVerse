/**
 * Sample pixels from a PNG produced by shot.mjs.
 *
 *   node .smoke/pixel.mjs .smoke/overlay-small.png 100,20 400,300
 *
 * Coordinates are x,y pairs in pixels. Prints the hex colour of each point.
 * Dependency-free: the PNG is decoded with node's built-in zlib.
 */
import { readFileSync } from 'node:fs'
import { inflateSync } from 'node:zlib'

const file = process.argv[2]
const points = process.argv.slice(3).map((p) => p.split(',').map(Number))

const buf = readFileSync(file)

/* ---- parse chunks ---- */
let pos = 8
let width = 0
let height = 0
let colorType = 6
const idat = []

while (pos < buf.length) {
  const len = buf.readUInt32BE(pos)
  const type = buf.toString('ascii', pos + 4, pos + 8)
  const data = buf.subarray(pos + 8, pos + 8 + len)
  if (type === 'IHDR') {
    width = data.readUInt32BE(0)
    height = data.readUInt32BE(4)
    colorType = data[9]
  } else if (type === 'IDAT') {
    idat.push(data)
  } else if (type === 'IEND') {
    break
  }
  pos += 12 + len
}

const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : null
if (!channels || buf[24] !== 8) {
  console.error('unsupported PNG (colour type %d, depth %d)', colorType, buf[24])
  process.exit(1)
}

const raw = inflateSync(Buffer.concat(idat))
const stride = width * channels
const pixels = Buffer.alloc(height * stride)

/* ---- undo the per-scanline filters ---- */
const paeth = (a, b, c) => {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  return pb <= pc ? b : c
}

let src = 0
for (let y = 0; y < height; y++) {
  const filter = raw[src++]
  const row = y * stride
  const prev = row - stride
  for (let x = 0; x < stride; x++) {
    const rawByte = raw[src++]
    const a = x >= channels ? pixels[row + x - channels] : 0
    const b = y > 0 ? pixels[prev + x] : 0
    const c = x >= channels && y > 0 ? pixels[prev + x - channels] : 0
    let value
    switch (filter) {
      case 0: value = rawByte; break
      case 1: value = rawByte + a; break
      case 2: value = rawByte + b; break
      case 3: value = rawByte + ((a + b) >> 1); break
      case 4: value = rawByte + paeth(a, b, c); break
      default: throw new Error('bad filter ' + filter)
    }
    pixels[row + x] = value & 0xff
  }
}

console.log(`${file} — ${width}x${height}, colour type ${colorType}`)
for (const [x, y] of points) {
  const i = y * stride + x * channels
  const hex =
    '#' +
    [pixels[i], pixels[i + 1], pixels[i + 2]]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  console.log(`  (${x}, ${y}) = ${hex}`)
}
