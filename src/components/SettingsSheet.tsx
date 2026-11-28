import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, Trash2, TriangleAlert } from 'lucide-react'
import { Modal, Button, SectionLabel } from './ui'
import {
  API_KEY_STORAGE_KEY,
  apiKeyOrigin,
  getArea,
  getBaseUrl,
  getModel,
  modelLabel,
  setApiKey,
  type ApiKeyOrigin,
} from '../lib/imageApi'
import { loadProgress, resetProgress } from '../lib/challengeEngine'

export function SettingsSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [key, setKey] = useState('')
  const [reveal, setReveal] = useState(false)
  const [saved, setSaved] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  /** Which key is in use: the one built into the site, or one stored here. */
  const [origin, setOrigin] = useState<ApiKeyOrigin>(() => apiKeyOrigin())

  useEffect(() => {
    if (!open) return
    setKey('')
    setReveal(false)
    setSaved(false)
    setConfirmReset(false)
    setOrigin(apiKeyOrigin())
  }, [open])

  const configured = origin !== 'none'

  const save = () => {
    setApiKey(key)
    setOrigin(apiKeyOrigin())
    setSaved(true)
    setKey('')
    window.setTimeout(() => setSaved(false), 2200)
  }

  /** Drop the key stored in this browser and fall back to the built-in one. */
  const forget = () => {
    setApiKey('')
    setOrigin(apiKeyOrigin())
  }

  return (
    <Modal open={open} onClose={onClose} title="Settings">
      <div className="space-y-6">
        <section>
          <SectionLabel>API key</SectionLabel>
          <div className="mt-3 space-y-3">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <KeyRound size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-canvas-400" />
                <input
                  type={reveal ? 'text' : 'password'}
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder={configured ? 'A key is already configured' : 'sk-...'}
                  spellCheck={false}
                  autoComplete="off"
                  className="h-10 w-full rounded-xl border border-canvas-200 bg-canvas-50 pl-9 pr-10 text-sm text-canvas-900 placeholder:text-canvas-400 focus:border-canvas-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setReveal((r) => !r)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-canvas-400 transition-colors hover:bg-canvas-100 hover:text-canvas-700"
                  aria-label={reveal ? 'Hide key' : 'Show key'}
                >
                  {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <Button variant="primary" onClick={save} disabled={!key.trim()}>
                Save
              </Button>
            </div>

            <div
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-relaxed ${
                configured
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-ember-200 bg-ember-50 text-ember-800'
              }`}
            >
              <TriangleAlert size={14} className="mt-0.5 shrink-0" />
              <span>
                {origin === 'build' ? (
                  <>
                    Using the key built into this site. Every visitor gets it automatically — there is nothing to
                    add.
                  </>
                ) : origin === 'browser' ? (
                  <>
                    Using the key stored in this browser. It overrides the one built into the site, and it never
                    leaves this device except in requests to the image API.
                  </>
                ) : (
                  <>
                    No key in this build and none in this browser, so no image can be generated. Add one above,
                    or set <code className="font-mono">VITE_IMAGE_API_KEY</code> in a{' '}
                    <code className="font-mono">.env</code> file and restart the dev server. Get a key at{' '}
                    <a
                      href="https://platform.minimax.io"
                      target="_blank"
                      rel="noreferrer"
                      className="underline underline-offset-2"
                    >
                      Open the provider console
                    </a>
                    .
                  </>
                )}
              </span>
            </div>

            {origin === 'browser' && (
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] leading-relaxed text-canvas-400">
                  Forget it to go back to the key built into the site.
                </p>
                <Button size="sm" variant="secondary" onClick={forget}>
                  <Trash2 size={13} />
                  Forget stored key
                </Button>
              </div>
            )}

            {saved && (
              <p className="text-xs font-medium text-emerald-700">Key saved to this browser.</p>
            )}

            <p className="text-[11px] leading-relaxed text-canvas-400">
              DoodleVerse runs entirely client-side, so the key is visible to anyone using this browser. Use a
              scoped key and rotate it if it is exposed. The <code className="font-mono">.env</code> file is
              gitignored and must never be committed.
            </p>
          </div>
        </section>

        <section className="border-t border-canvas-200 pt-5">
          <SectionLabel>Generation</SectionLabel>
          <dl className="mt-3 space-y-2 text-sm">
            {[
              ['Endpoint', getBaseUrl()],
              ['Model', modelLabel(getModel())],
              ['Resolution tier', getArea()],
              ['Reference mode', 'Image-to-image (drawing uploaded as a reference)'],
            ].map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-6">
                <dt className="text-canvas-500">{label}</dt>
                <dd className="text-right font-medium text-canvas-800">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 text-[11px] leading-relaxed text-canvas-400">
            Set these in your <code className="font-mono">.env</code> file. See{' '}
            <code className="font-mono">.env.example</code> for every available option.
          </p>
        </section>

        <section className="border-t border-canvas-200 pt-5">
          <SectionLabel>Local data</SectionLabel>
          <div className="mt-3 flex items-center justify-between gap-4 rounded-xl border border-canvas-200 bg-canvas-50 px-3.5 py-3">
            <div>
              <p className="text-sm font-medium text-canvas-800">Reset game progress</p>
              <p className="mt-0.5 text-xs text-canvas-500">
                Clears streaks, achievements and challenge history. Gallery artwork is kept.
              </p>
            </div>
            {confirmReset ? (
              <div className="flex shrink-0 gap-2">
                <Button size="sm" variant="ghost" onClick={() => setConfirmReset(false)}>
                  Cancel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    resetProgress()
                    setConfirmReset(false)
                  }}
                >
                  Reset
                </Button>
              </div>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setConfirmReset(true)}>
                <Trash2 size={13} />
                Reset
              </Button>
            )}
          </div>
        </section>
      </div>
    </Modal>
  )
}

export { API_KEY_STORAGE_KEY, loadProgress }
