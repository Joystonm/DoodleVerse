import { AnimatePresence, motion } from 'framer-motion'
import { Check, Sparkles, WandSparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { GenerationPhase } from '../types'

const STAGES = [
  'Capturing your drawing',
  'Preparing the image reference',
  'MiniMax is transforming it',
  'Finishing the artwork',
] as const

const PHASE_STAGE: Record<GenerationPhase, number> = {
  capture: 0,
  reference: 1,
  transform: 2,
  finish: 3,
}

/**
 * The Magic Transform overlay — the interstitial shown while a generation is
 * running.
 *
 * It is deliberately a solid, light card: an earlier version used a
 * translucent panel with a sweeping highlight, which made the text
 * unreadable on a busy background. Everything here sits on an opaque white
 * surface with full-contrast ink.
 */
export function TransformOverlay({
  open,
  progress,
  label,
  previewUrl,
  phase,
  title = 'Magic Transform',
}: {
  open: boolean
  progress: number
  label: string
  previewUrl?: string
  phase?: GenerationPhase
  title?: string
}) {
  const [elapsed, setElapsed] = useState(0)

  // A running clock: the request can take a while, and knowing it is still
  // ticking is reassuring in a way a frozen percentage is not.
  useEffect(() => {
    if (!open) {
      setElapsed(0)
      return
    }
    setElapsed(0)
    const id = window.setInterval(() => setElapsed((e) => e + 1), 1000)
    return () => window.clearInterval(id)
  }, [open])

  // The stage comes from the real phase when the caller knows it, and falls
  // back to the coarse progress value otherwise.
  const stage = phase
    ? PHASE_STAGE[phase]
    : Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length))

  const pct = Math.max(0, Math.min(100, Math.round(progress * 100)))
  // While MiniMax is working the duration is unknown, so the bar sweeps
  // rather than pretending to know a percentage.
  const indeterminate = phase ? phase !== 'finish' : pct === 0
  const settled = phase ? phase === 'finish' : pct >= 100

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas-950/70 px-4 py-6 backdrop-blur-[2px]"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: -8 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="relative w-full max-w-[420px] overflow-hidden rounded-2xl border border-canvas-200 bg-white shadow-[0_28px_70px_-28px_rgba(30,26,21,0.45)]"
          >
            {/* Hairline progress along the top edge of the card. */}
            <div className="absolute inset-x-0 top-0 h-[3px] overflow-hidden bg-canvas-100">
              {indeterminate && !settled ? (
                <div className="dv-indeterminate h-full w-[45%] rounded-full bg-gradient-to-r from-magic-500 to-ember-500" />
              ) : (
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-magic-500 to-ember-500"
                  initial={false}
                  animate={{ width: `${settled ? 100 : Math.max(6, pct)}%` }}
                  transition={{ duration: 0.5, ease: 'easeOut' }}
                />
              )}
            </div>

            <div className="px-5 pb-5 pt-6 sm:px-6">
              {/* Header */}
              <div className="flex items-start gap-3">
                <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-magic-100 bg-magic-50 text-magic-600">
                  <motion.span
                    className="absolute inset-0 rounded-xl bg-magic-100"
                    animate={{ opacity: [0, 0.75, 0] }}
                    transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
                  />
                  <WandSparkles size={20} className="relative" />
                </span>

                <div className="min-w-0 flex-1 pt-0.5">
                  <h2 className="font-display text-[19px] leading-tight text-canvas-900">{title}</h2>
                  {label ? (
                    <p className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-canvas-500">
                      Re-rendering your sketch as{' '}
                      <span className="font-medium text-canvas-800">{label}</span>
                    </p>
                  ) : (
                    <p className="mt-1 text-[12.5px] text-canvas-500">Working on your artwork</p>
                  )}
                </div>

                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt=""
                    className="h-11 w-14 shrink-0 rounded-lg border border-canvas-200 bg-canvas-50 object-contain"
                  />
                )}
              </div>

              {/* Stages */}
              <ol className="mt-5 space-y-0.5">
                {STAGES.map((text, i) => {
                  const done = i < stage
                  const active = i === stage
                  return (
                    <li
                      key={text}
                      className={`flex items-center gap-3 rounded-lg px-2.5 py-2 ${
                        active ? 'bg-canvas-50' : ''
                      }`}
                    >
                      <span className="relative grid h-5 w-5 shrink-0 place-items-center">
                        {done ? (
                          <motion.span
                            initial={{ scale: 0.5, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                            className="grid h-5 w-5 place-items-center rounded-full bg-jade-500 text-white"
                          >
                            <Check size={12} strokeWidth={3} />
                          </motion.span>
                        ) : active ? (
                          <>
                            <span className="absolute inset-0 rounded-full bg-magic-500/20 dv-pulse" />
                            <span className="relative grid h-5 w-5 place-items-center rounded-full border-2 border-magic-500 bg-white">
                              <span className="h-1.5 w-1.5 rounded-full bg-magic-500" />
                            </span>
                          </>
                        ) : (
                          <span className="grid h-5 w-5 place-items-center rounded-full border border-canvas-200 bg-white text-[10px] font-semibold text-canvas-400">
                            {i + 1}
                          </span>
                        )}
                      </span>

                      <span
                        className={`min-w-0 flex-1 truncate text-[13px] ${
                          done
                            ? 'text-canvas-500'
                            : active
                              ? 'font-medium text-canvas-900'
                              : 'text-canvas-400'
                        }`}
                      >
                        {text}
                      </span>

                      {active && (
                        <span className="shrink-0 text-[11px] font-medium text-magic-600">Working</span>
                      )}
                    </li>
                  )
                })}
              </ol>

              {/* Status line */}
              <div className="mt-5 flex items-center justify-between gap-3 border-t border-canvas-100 pt-4">
                <span className="flex items-center gap-1.5 text-[12px] font-medium text-canvas-600">
                  <Sparkles size={13} className="text-magic-600" />
                  {settled ? 'Almost there' : `Working · ${elapsed}s`}
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-canvas-400">
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-jade-500" />
                  Powered by MiniMax
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
