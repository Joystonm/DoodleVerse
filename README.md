# DoodleVerse

A creative AI drawing game that runs **entirely in the browser**. Pick a canvas, draw something, choose an
AI style, and the AI re-renders your actual sketch into a finished piece of artwork.

Every drawing, texture, transformation and stored artwork lives in your browser — no Express, no Node app, no
Supabase, no Firebase, no database of your own. The image API is called straight from the page, with no proxy
in between.

The one thing that runs on a server is the **daily generation limit**: a small Vercel function that counts how
many images each visitor has asked for today, so a shared API key cannot be drained. See
[Daily generation limit](#daily-generation-limit).

---

## Quick start

```bash
npm install
cp .env.example .env      # then paste your API key into .env
npm run dev
```

Open <http://localhost:5173>.

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server (port 5173) |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run typecheck` | Type-check only |

---

## Configuration

All configuration comes from Vite environment variables. Copy `.env.example` to `.env` and fill it in:

```ini
VITE_IMAGE_API_KEY=your_api_key
VITE_IMAGE_BASE_URL=https://api.minimax.io
VITE_IMAGE_MODEL=MiniMax-H3-Image
VITE_IMAGE_AREA=2K
VITE_IMAGE_N=3
```

| Variable | Default | Purpose |
| --- | --- | --- |
| `VITE_IMAGE_API_KEY` | — | Your API key. Required for generation. |
| `VITE_IMAGE_BASE_URL` | `https://api.minimax.io` | API host. |
| `VITE_IMAGE_MODEL` | `MiniMax-H3-Image` | `MiniMax-H3-Image` (image edits) or `image-01` (subject reference, legacy). |
| `VITE_IMAGE_AREA` | `2K` | Output resolution for the H3 model: `1K`, `2K` or `4K`. |
| `VITE_IMAGE_N` | `3` | Default number of variations per request. |

Get a key from the provider console — <https://platform.minimax.io> → **API Keys** — and paste it into
`VITE_IMAGE_API_KEY`.

### You can also paste the key at runtime

If you would rather not put the key in `.env`, try to transform a drawing without one: the studio
raises a **This site has no API key** banner with an **Add API key** button that opens the settings
sheet. Enter the key there and it is stored in `localStorage` under `doodlevelse.imageApi.apiKey`,
which takes priority over the environment variable. The settings sheet says which of the two is in
use, and can forget the stored one to go back to the built-in key.

### The key in the published site

Vite compiles `VITE_*` variables into the bundle **at build time**, so the key has to be present
when the site is built — not when it is visited.

On Vercel: set `VITE_IMAGE_API_KEY` in **Settings → Environment Variables** and redeploy. The key
is then compiled into the bundle, every visitor gets it automatically, and nobody is ever asked to
add one.

Two things catch people out:

- **Preview deployments have their own environment.** A preview build does not see the Production
  variables, so a preview asks for a key while the production site works fine. Add the variable to
  the Preview environment too, or ignore previews.
- **The bundle keeps the key it was built with.** Changing the variable needs a redeploy; an old
  tab that is still running the previous bundle keeps using the previous key.

A site built without a key says so plainly — *"This site has no API key"* — and refuses to generate.
That message names the deployment, not the visitor, because a visitor cannot fix it.

### A note on the key

Vite environment variables are compiled into the JavaScript bundle. **Anyone with the built site can read the
key.** That is an unavoidable property of a browser-only app — it is why there is no backend here. Keep the
key scoped to your account with spending limits, and do not deploy a public build with a production key
baked in unless you accept that.

`.env` and `.env.*` are git-ignored; only `.env.example` is committed, and it contains no secret.

---

## How the AI transformation works

The image service's endpoints were verified to allow browser-origin requests directly
(`Access-Control-Allow-Origin: *`, with `Authorization` in the allowed request headers), so **the browser
calls the image API directly**. The image itself never touches a server — only the count of requests does,
for the [daily limit](#daily-generation-limit).

Two API paths are supported, chosen by `VITE_IMAGE_MODEL`:

- **`MiniMax-H3-Image` → `POST /v1/images/edits`**
  The drawing is uploaded as a base64 image reference (`images[].image_url`), with the style prompt in
  `prompt`. Responses use `response_format: "b64_json"`, so the image arrives inline — no expiring CDN URL,
  no extra cross-origin fetch.

- **`image-01` → `POST /v1/image_generation`** (legacy)
  The drawing is uploaded as a `subject_reference` with `type: "character"`, and the response uses
  `response_format: "base64"`.

Per-image list prices come from the image service's
[pricing overview](https://platform.minimax.io/docs/pricing/overview); the result page shows an estimated
cost per request.

Your **actual drawing** is sent as the image reference — not a text description of it. Two reference modes
are available in the studio:

- **Subject only** — the ink is cropped to its bounds, padded, and laid on a clean white ground. This is
  what image-reference conditioning expects, and it keeps the canvas texture from confusing the model.
- **Full canvas** — exactly what you see, texture included, for when the surface is part of the idea.

Each style has its own detailed art-direction prompt, and the prompt explicitly instructs the model to
preserve the subject's composition and features.

### Avoiding duplicate requests

- One style → **one** request with `n: 3`, giving three variations from a single call.
- Style Roulette → three requests with `n: 1`, because each style needs its own prompt.
- The reference image is rendered **once** and reused across every request in a batch.

---

## Daily generation limit

Every visitor gets **5 generations a day**. The count lives on the server, so it cannot be raised from the
browser — clearing site data, opening a private window or editing `localStorage` all leave it where it is.

Each generation is counted when it is *asked for*, not when it succeeds: the studio takes one unit from the
allowance before the request goes out, and a request that never received a unit is never sent.

### How it works

| | |
| --- | --- |
| `GET /api/usage` | How many are left today. Spends nothing. |
| `POST /api/usage` | Takes one generation. Refused once the day's allowance is gone. |

The counter is keyed by the visitor's IP address and the current **UTC** day, and it lives in Upstash Redis
(the service Vercel's Marketplace lists as *Vercel KV*). The step that takes a unit is a single Lua script,
so two visitors arriving at once cannot both slip past the last one.

When the allowance is used up, the Transform and Regenerate buttons are disabled and the page says when it
resets. If the counter cannot be reached at all, the request is **refused** — a limit that can be bypassed by
being offline is not a limit.

### Setting it up

Add these to the Vercel project's environment variables (Settings → Environment Variables):

| Variable | Required | What it is |
| --- | --- | --- |
| `KV_REST_API_URL` | yes | The Upstash Redis REST URL. |
| `KV_REST_API_TOKEN` | yes | The Upstash Redis REST token. |
| `DAILY_GENERATION_LIMIT` | no | Generations per day. Defaults to `5`. |

Create the store from the Vercel Marketplace (Upstash), or at
[console.upstash.com](https://console.upstash.com) — it hands out both values. The app is then deployed as
usual: `api/usage.ts` is picked up as a serverless function automatically, and `vercel.json` keeps the SPA
rewrite from swallowing the `/api` route.

Add them to **Production**. Preview deployments have their own environment, so a preview only sees them
if you add them there too. Environment variables reach a deployment only when it is redeployed — changing
one does not change the site that is already live.

Without `KV_REST_API_URL` and `KV_REST_API_TOKEN` the endpoint answers `503` and **no generation is
possible** — the site fails closed rather than open, so a missing variable cannot quietly cost you money.

> `api/usage.ts` is deliberately a single file that imports nothing. The package is `"type": "module"`, so
> the platform runs the function as ESM, where a relative import has to name its extension. A helper file
> that never makes it into the deployment does not fail the build — it fails when the function is *called*,
> and the visitor sees a bare `500` instead of an answer. The limit logic the dev server needs lives in the
> same file for that reason.

### Locally

`npm run dev` answers the same routes from an in-memory counter, so the studio behaves exactly as it does
when deployed and the limit can be exercised without a store. The counter resets when the dev server
restarts. To try a different number, set `DAILY_GENERATION_LIMIT` in `.env`:

```ini
DAILY_GENERATION_LIMIT=5
```

### What this does not stop

The API key is compiled into the JavaScript bundle, so **a determined visitor can still call the image API
directly** from the browser console, or reach it from a different address (a VPN, mobile data) and get a
fresh allowance of five. This limit stops the app from spending more than five generations per visitor per
day; it does not make the key secret. Only a proxy — where the key stays on the server and the browser
never sees it — closes that hole.

---

## Features

### Ten canvas environments

Each one is a real drawing surface with procedurally generated texture — not a flat background colour. The
texture is rendered on its own canvas layer, so it survives drawing, theme switching and export.

| | | |
| --- | --- | --- |
| Vintage Parchment | Cartoon | Watercolour |
| Newsprint | Pixel Grid | Blueprint |
| Digital | Chalkboard | Comic |
| Whiteboard | | |

Switching themes mid-drawing never loses a stroke, because the drawing lives on a separate transparent layer
from the texture.

### Drawing studio

Nine drawing tools (Pencil, Pen, Marker, Brush, Spray, Watercolour, Chalk, Pixel, Eraser) and three shape
tools (Line, Rectangle, Circle), plus undo, redo and clear.

- Full Pointer Events support: mouse, touch and stylus, with pressure when the device reports it.
- Real undo/redo history over **vector strokes**, so undo is exact, resize replays losslessly, and the
  procedural brushes are deterministic (each stroke carries a seed).
- Brush size (1–120), opacity, a theme-aware palette, universal swatches and a custom colour picker.
- `Ctrl`/`Cmd` + `Z` undoes, `Ctrl`/`Cmd` + `Shift` + `Z` redoes.
- The canvas is responsive; resizing keeps the drawing.

### Twenty AI styles

Cartoon 3D, Anime, Fantasy, Watercolour, Oil Painting, Cyberpunk, Pixel Art, Photorealistic, Comic Book,
Clay, Paper Cut, Low Poly, Vintage, Pencil Sketch, Storybook, Retro 80s, Gothic, Isometric, Surreal and
Cinematic — each with its own preview card, gradient and style-specific prompt.

The canvas theme and the AI style are completely independent: you can draw on newsprint and transform it
into a cyberpunk neon poster.

### Magic Transform

A full-screen interstitial with a solid, high-contrast card: the style being applied, the four real steps of
the request (capturing the drawing → preparing the reference → AI rendering → finishing the artwork), a
running timer and an indeterminate progress hairline. The steps come from the actual work being done, not from
a timer, and the card shows a live thumbnail of your drawing.

### Gallery

Everything you make is stored locally in **IndexedDB** (`doodlevelse` database) — the original drawing, the
composited artwork, every generated variation, the canvas theme, the AI style, the date and any challenge
information. From the gallery you can view, download, delete, compare against the original, or reopen a
piece in the studio and transform it again in a different style.

### Drawing challenges

A local collection of 64 prompts across Creatures, Vehicles, Places, Worlds, Characters, Objects and
Abstract, with three difficulty levels and per-prompt hints.

- A **daily challenge** that is deterministic — the same prompt for everyone on a given day.
- **Random prompt** generation, optionally filtered by difficulty.
- A **countdown timer** scaled to the difficulty (5 / 10 / 20 minutes).
- **Score tracking**, **daily streaks**, and 12 **achievements**.
- Progress is kept in `localStorage` and can be reset from Settings.

---

## Tech

- React 19 + TypeScript 5.9 + Vite 7
- Tailwind CSS v4 (CSS-first `@theme` configuration, via `@tailwindcss/vite`)
- HTML Canvas 2D API for the drawing surface, textures and export
- Framer Motion for transitions
- lucide-react for icons
- React Router v7 for the six pages

No runtime dependencies beyond the above.

### Pages

| Route | Page |
| --- | --- |
| `/` | Home |
| `/canvas` | Canvas selector |
| `/studio` | Drawing studio |
| `/result` | AI result |
| `/challenges` | Challenges |
| `/gallery` | My gallery |

---

## Project structure

```
src/
  components/     Canvas, toolbar, brush panel, style gallery, comparisons, modals
  data/           canvasThemes.ts (10 texture engines), aiStyles.ts (20 styles), challenges.ts
  lib/            brushes.ts, textures.ts, exporter.ts, imageApi.ts, usageLimit.ts, db.ts, challengeEngine.ts
  pages/          Home, CanvasSelector, Studio, Result, Challenges, Gallery
  state/          StudioContext.tsx — drawing, brush, theme, style, variations
  hooks/          useGallery.ts
api/
  usage.ts        The Vercel function behind /api/usage, and the shared limit
                  logic the dev server uses (one file on purpose — see below)
.smoke/
  cdp.mjs         Headless smoke test (see below)
  result-check.mjs  Focused regression check for the /result comparison
  persist-check.mjs Isolation check for the IndexedDB session restore
  header-check.mjs   Checks the top-bar navigation and the settings sheet
  limit-check.mjs    Checks the daily generation limit
  limit-ui-check.mjs Checks that the limit reaches the studio and result pages
  function-check.mjs Checks the /api/usage function the way the platform runs it
  key-check.mjs      Checks that a published site never asks for an API key
  vite-nokey.config.ts  A dev server with no API key, for the check above
  shot.mjs        Screenshot helper
  overflow.mjs    Layout overflow report
  pixel.mjs       PNG pixel sampler
```

---

## Smoke test

`.smoke/cdp.mjs` drives headless Chrome over the DevTools Protocol using Node's built-in
`WebSocket` — it adds **no dependencies**. It checks the real workflow end to end:

```bash
npm run dev            # in one terminal
node .smoke/cdp.mjs    # in another
```

It verifies that all six pages render without console errors, that drawing registers on the ink
layer, that undo/redo and theme switching preserve the drawing pixel-for-pixel, that all twelve
tools switch, that the challenge timer runs, that Style Roulette picks three styles, that a
missing API key fails gracefully, that saving writes to IndexedDB and reopens in the gallery, and
that a Magic Transform sends **exactly one** request carrying the drawing as a base64 PNG
reference. The image API call is intercepted with a stub, so the test never spends money.

Set `DV_TRACE=1` to log every evaluated expression, and `BASE_URL` to point it at a different
origin.

`.smoke/result-check.mjs` is a focused companion for the `/result` page. It stubs the image API so that
the *first* generation answers with solid red images and every later call with solid blue ones,
which makes "is the comparison still showing the old picture?" a question with an unambiguous
answer. It then draws, generates, and asserts that:

- the comparison shows the generated image against the original, revealed through a clip path
  rather than a squashed second copy, with `touch-action: none` so a touch drag never scrolls the
  page;
- a fast drag moves the wipe with the pointer **without** re-rendering React state on every
  `pointermove` — the position is written to a CSS custom property inside a single animation
  frame, and the committed value only follows on release;
- the handle responds to the arrow keys;
- regenerating in a different style swaps the picture in the comparison view, moves the badge to
  the new style, adds the new result to the grid and marks it as the one being compared — and
  makes exactly one further API call.

```bash
node .smoke/result-check.mjs
```

`.smoke/persist-check.mjs` isolates the other half: it draws one stroke, waits for the session to be
written, reloads the page and checks the drawing comes back. It exists because the long smoke
test reports IndexedDB timeouts that do not reproduce on their own — the app's persistence is
fine, the probe inside the long run is what stalls.

```bash
node .smoke/persist-check.mjs
```

`.smoke/header-check.mjs` covers the top bar: that it carries the navigation it is supposed to
carry and nothing else, that the settings sheet — the only place the API key can be typed —
still opens through the `dv:settings` event the "Add API key" button dispatches, and that the
`/challenges` and `/gallery` routes still render even though nothing links to them from the
navigation any more.

```bash
node .smoke/header-check.mjs
```

`.smoke/limit-check.mjs` covers the daily limit: that `/api/usage` reports how many generations are left
without spending any, that each `POST` spends exactly one, that the request past the limit is refused
without moving the count, and that reading the counter never changes it. The dev server answers the same
routes, so it runs against `npm run dev`.

```bash
node .smoke/limit-check.mjs
```

`.smoke/limit-ui-check.mjs` covers the other half — that the limit reaches the interface. It asks the
server what the allowance is, draws a stroke, and checks that the studio and the result page both say how
many generations are left, that the Magic Transform, Regenerate and random-styles buttons are enabled
while the allowance lasts and disabled once it is gone, and that the studio explains the refusal. Run it
once before and once after `limit-check.mjs` to cover both states.

```bash
node .smoke/limit-ui-check.mjs
```

`.smoke/function-check.mjs` covers the function itself rather than the interface. It bundles `api/usage.ts`
the way the platform runs it, checks that the file imports nothing at all, and then calls the handler: with
no store configured it has to answer `503` and name the missing variables, with a store that cannot be
reached it has to answer `502`, and with a request it cannot read it still has to answer with JSON rather
than throwing. It also checks the counting, the per-address separation, and the UTC day.

```bash
node .smoke/function-check.mjs
```

`.smoke/key-check.mjs` checks that a published site never asks its visitors for an API key. It works out
for itself what the build is like: a build **with** a key must not show the key notice and must not
produce an "API key" error, while a build **without** one must say so plainly and name the deployment
rather than the visitor. The image API is stubbed, so nothing is ever sent.

```bash
node .smoke/key-check.mjs                          # against npm run dev
```

To check the other half — what a deployment published without a key looks like — start a second server
whose `envDir` holds no `.env` file, and point the check at it:

```bash
npx vite --config .smoke/vite-nokey.config.ts      # port 5180, no key
BASE_URL=http://localhost:5180 node .smoke/key-check.mjs
```

Two smaller helpers sit alongside it, both dependency-free:

```bash
node .smoke/shot.mjs /studio 1440 900 studio          # screenshot a route
node .smoke/shot.mjs /studio 390 844 mobile full       # …at phone width, full page
node .smoke/overflow.mjs /studio 390 844               # report horizontal overflow
node .smoke/pixel.mjs .smoke/studio.png 700,20         # sample a pixel's hex colour
```

`shot.mjs` takes `<path> [width] [height] [outName] [full] [script] [drag]` — the optional
`script` runs in the page before the capture (useful for opening a menu) and `drag` draws a
squiggle on the canvas so a screenshot shows real ink. `overflow.mjs` lists every element wider
than the viewport, which is how the studio's mobile layout was traced to the one element that
was setting the column width. `pixel.mjs` decodes a captured PNG and prints the colour of given
points, which is how the transform overlay's scrim was measured instead of eyeballed.

The smoke test intercepts every image API call with a stub, so it never spends money — including
when the machine it runs on has a key in `.env`.

---

## Entire — agent session tracking

This repo has [Entire](https://entire.com) enabled, so every Claude Code session that touches it is
recorded as a *checkpoint*: the prompts, the edits and the decisions, anchored to the commit they
belong to.

The [Entire CLI](https://docs.entire.io/cli) is installed and wired in:

- `.entire/settings.json` — checkpoint storage (git refs, one ref per checkpoint)
- `.entire/.gitignore` — keeps `tmp/`, `metadata/`, `logs/` and local settings untracked
- `.claude/settings.json` — the Claude Code hooks (session start/stop, pre/post task, user prompt,
  subagent, stop-failure)
- git hooks — `pre-push`, `commit-msg`, `post-commit`, `post-rewrite`, `prepare-commit-msg`

```bash
entire status        # is Entire on, for which agent, where checkpoints sync to
entire doctor        # diagnose and fix session issues
entire search "canvas resize"   # semantic search across checkpoints, commits and sessions
entire checkpoint explain       # what a checkpoint contains and why it was created
entire session list             # the sessions recorded in this repo
entire activity                 # your activity overview
```

Checkpoints are pushed to `origin` on `git push`, which is what makes them appear on
[entire.com/gh/Joystonm/DoodleVerse](https://entire.com/gh/Joystonm/DoodleVerse). **This repo is
public, and checkpoints contain agent transcripts.** Secret redaction is best effort, not
bulletproof — a session that reads `.env` could put the API key into a transcript. To keep
sessions on this machine only:

```bash
entire configure --local --skip-push-sessions
```

Existing Claude Code transcripts can be imported as read-only checkpoints:

```bash
entire import claude-code            # the past month, anchored to a commit
entire import claude-code --dry-run  # report first
```

---

## Browser support

Chrome / Edge / Firefox / Safari (current versions). Requires Pointer Events, Canvas 2D, IndexedDB and
`localStorage`. Private-browsing modes that block IndexedDB will fall back to an empty gallery rather than
crashing.

---

## Licence

Personal project. The image service and the model names used with it are trademarks of their respective
owners.
