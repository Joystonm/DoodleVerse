/**
 * A dev server with no API key.
 *
 * `envDir` points at a folder with no `.env` file in it, so the build carries
 * no key — which is exactly what a deployment published without
 * VITE_IMAGE_API_KEY looks like. Used by .smoke/key-check.mjs to check the
 * message a keyless site shows.
 *
 *   npx vite --config .smoke/vite-nokey.config.ts
 *   BASE_URL=http://localhost:5180 node .smoke/key-check.mjs
 */
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mergeConfig } from 'vite'
import base from '../vite.config'

const here = dirname(fileURLToPath(import.meta.url))

export default mergeConfig(base, {
  root: resolve(here, '..'),
  // A folder with no .env in it: the build gets no key.
  envDir: resolve(here, 'nokey-env'),
  server: {
    // DV_NOKEY_PORT moves it aside when 5180 is already taken.
    port: Number(process.env.DV_NOKEY_PORT || 5180),
    // Fail rather than land on another port — a silent port change would
    // point the check at the wrong server.
    strictPort: true,
    host: true,
  },
})
