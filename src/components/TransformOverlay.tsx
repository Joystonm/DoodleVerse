import { AnimatePresence, motion } from 'framer-motion'
import { Sparkles, WandSparkles } from 'lucide-react'
import { useEffect, useState } from 'react'

const STAGES = [
  'Capturing your drawing',
  'Preparing the image reference',
  'MiniMax is transforming it',
  'Finishing the artwork',
]

/**
 * The Magic Transform overlay — the animated interstitial between drawing and
 * result. Progress is driven by the real generation progress where available.
 */
export function TransformOverlay({
  open,
  progress,
  label,
  previewUrl,
}: {
  open: boolean
  progress: number
  label: string
  previewUrl?: string
}) {
  const [stage, setStage] = useState(0)

  useEffect(() => {
    if (!open) {
      setStage(0)
      return
    }
    const target = Math.min(STAGES.length - 1, Math.floor(progress * STAGES.length))
    const timer = window.setTimeout(() => setStage(target), 220)
    return () => window.clearTimeout(timer)
  }, [open, progress])

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-canvas-950/80 p-6 backdrop-blur-md"
        >
          <div className="relative w-full max-w-md">
            {/* Orbiting rings */}
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-64 w-64 -translate-x-1/2 -translate-y-1/2">
              <div className="dv-ring absolute inset-0 rounded-full border border-magic-400/60" />
              <div
                className="dv-ring absolute inset-6 rounded-full border border-ember-400/50"
                style={{ animationDelay: '0.6s' }}
              />
              <div
                className="dv-ring absolute inset-12 rounded-full border border-white/30"
                style={{ animationDelay: '1.2s' }}
              />
            </div>

            <motion.div
              initial={{ scale: 0.94, y: 14 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, y: -10 }}
              transition={{ type: 'spring', stiffness: 260, damping: 26 }}
              className="relative overflow-hidden rounded-3xl border border-white/15 bg-white/10 p-8 text-center backdrop-blur-xl"
            >
              <div className="dv-sweep pointer-events-none absolute inset-0 overflow-hidden" />

              <div className="relative">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2.4, repeat: Infinity, ease: 'linear' }}
                  className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-magic-500 to-ember-500 text-white shadow-[0_10px_30px_-10px_rgba(139,92,246,0.9)]"
                >
                  <WandSparkles size={24} />
                </motion.div>

                <h2 className="font-display text-2xl text-white">Magic Transform</h2>

                <p className="mt-1.5 text-[13px] text-white/70">{label ? `Style: ${label}` : 'Working on your artwork'}</p>

                <div className="mt-6 space-y-2.5 text-left">
                  {STAGES.map((text, i) => (
                    <motion.div
                      key={text}
                      initial={{ opacity: 0.25 }}
                      animate={{ opacity: i <= stage ? 1 : 0.25 }}
                      transition={{ duration: 0.3 }}
                      className="flex items-center gap-2.5 text-[13px]"
                    >
                      <span
                        className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                          i < stage
                            ? 'bg-jade-500 text-white'
                            : i === stage
                              ? 'bg-white text-magic-700'
                              : 'bg-white/20 text-white/60'
                        }`}
                      >
                        {i < stage ? '✓' : i + 1}
                      </span>
                      <span className={i <= stage ? 'text-white' : 'text-white/50'}>{text}</span>
                    </motion.div>
                  ))}
                </div>

                <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
                  <motion.div
                    className="h-full rounded-full bg-gradient-to-r from-magic-400 to-ember-400"
                    animate={{ width: `${Math.max(6, Math.round(progress * 100))}%` }}
                    transition={{ duration: 0.4, ease: 'easeOut' }}
                  />
                </div>

                <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-white/50">
                  <Sparkles size={11} />
                  Powered by MiniMax
                </p>
              </div>
            </motion.div>

            {previewUrl && (
              <motion.img
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 }}
                src={previewUrl}
                alt=""
                className="dv-float mx-auto mt-6 w-40 rounded-xl border border-white/20 shadow-2xl"
              />
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
