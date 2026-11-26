import { useCallback, useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Dices, Lock } from 'lucide-react'
import { AI_STYLES } from '../data/aiStyles'
import { useStudio } from '../state/StudioContext'
import type { AiStyleId } from '../types'
import { getIcon } from './icons'
import { Button, SectionLabel } from './ui'

export function StyleGallery({ compact = false }: { compact?: boolean }) {
  const { styleId, setStyle } = useStudio()

  return (
    <div>
      {!compact && <SectionLabel className="mb-2.5">AI transformation style</SectionLabel>}
      <div
        className={`grid gap-2 ${
          compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
        }`}
      >
        {AI_STYLES.map((style) => {
          const active = style.id === styleId
          const Icon = getIcon(style.icon)
          return (
            <button
              key={style.id}
              type="button"
              onClick={() => setStyle(style.id)}
              title={style.name}
              aria-pressed={active}
              className={`group relative flex flex-col overflow-hidden rounded-xl border text-left transition-all duration-200 ${
                active
                  ? 'border-canvas-900 bg-white shadow-[0_6px_20px_-10px_rgba(30,26,21,0.5)]'
                  : 'border-canvas-200 bg-white hover:-translate-y-0.5 hover:border-canvas-300 hover:shadow-[0_6px_18px_-12px_rgba(30,26,21,0.35)]'
              }`}
            >
              <div
                className={`relative flex items-center justify-center overflow-hidden ${
                  compact ? 'h-12' : 'h-16'
                } ${compact ? '' : 'mb-2'}`}
                style={{ background: `linear-gradient(135deg, ${style.gradient[0]}, ${style.gradient[1]})` }}
              >
                <div className="absolute inset-0 opacity-25 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.9)_1px,transparent_0)] [background-size:9px_9px]" />
                <Icon size={compact ? 18 : 24} className="relative text-white drop-shadow-sm" strokeWidth={1.9} />
              </div>

              <div className={compact ? 'px-1.5 pb-2 pt-0' : 'px-2.5 pb-2.5'}>
                <p
                  className={`font-semibold leading-tight text-canvas-900 ${
                    compact ? 'line-clamp-2 break-words text-[10px]' : 'break-words text-[13px]'
                  }`}
                >
                  {style.name}
                </p>
                {!compact && (
                  <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-canvas-500">
                    {style.short}
                  </p>
                )}
              </div>

              {active && (
                <motion.span
                  initial={{ scale: 0, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ type: 'spring', stiffness: 500, damping: 24 }}
                  className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-canvas-900 text-canvas-50"
                >
                  <Check size={12} strokeWidth={3} />
                </motion.span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * Style Roulette — rolls three distinct styles at random so the same sketch
 * can be interpreted three completely different ways.
 */
export function StyleRoulette({ onRoll }: { onRoll: (ids: AiStyleId[]) => void }) {
  const { styleId, setStyle } = useStudio()
  const [slots, setSlots] = useState<AiStyleId[]>([])
  const [rolling, setRolling] = useState(false)
  const [locked, setLocked] = useState<boolean[]>([false, false, false])
  const timerRef = useRef<number | null>(null)

  const pickThree = useCallback(
    (keep: AiStyleId[]): AiStyleId[] => {
      const pool = AI_STYLES.filter((s) => s.id !== styleId && !keep.includes(s.id))
      const out = [...keep]
      const shuffled = [...pool].sort(() => Math.random() - 0.5)
      while (out.length < 3 && shuffled.length) out.push(shuffled.pop()!.id)
      return out
    },
    [styleId],
  )

  const roll = useCallback(() => {
    if (rolling) return
    setRolling(true)
    setSlots([])
    const steps = 22
    let i = 0
    const tick = () => {
      i += 1
      const keep = slots.filter((_, idx) => locked[idx])
      setSlots(pickThree(keep))
      if (i < steps) {
        timerRef.current = window.setTimeout(tick, 70 + i * 4)
      } else {
        setRolling(false)
        const final = pickThree(slots.filter((_, idx) => locked[idx]))
        setSlots(final)
        onRoll(final)
      }
    }
    tick()
  }, [locked, onRoll, pickThree, rolling, slots])

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current)
    }
  }, [])

  const toggleLock = (index: number) => {
    if (rolling) return
    setLocked((l) => l.map((v, i) => (i === index ? !v : v)))
  }

  return (
    <div className="rounded-2xl border border-magic-200 bg-gradient-to-br from-magic-50 to-white p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <SectionLabel className="text-magic-600">Style roulette</SectionLabel>
          <p className="mt-1 text-[12px] leading-snug text-canvas-600">
            Spin three random styles for the same sketch.
          </p>
        </div>
        <Button variant="magic" size="sm" onClick={roll} disabled={rolling} className="shrink-0">
          <Dices size={14} className={rolling ? 'dv-spin-slow' : ''} />
          {rolling ? 'Rolling…' : 'Spin'}
        </Button>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => {
          const style = slots[i] ? AI_STYLES.find((s) => s.id === slots[i]) : null
          const Icon = style ? getIcon(style.icon) : null
          return (
            <button
              key={i}
              type="button"
              onClick={() => toggleLock(i)}
              className={`relative h-[68px] overflow-hidden rounded-xl border transition-colors ${
                locked[i]
                  ? 'border-magic-400 bg-magic-50'
                  : style
                    ? 'border-canvas-200 bg-white'
                    : 'border-dashed border-canvas-300 bg-canvas-50'
              }`}
              title={locked[i] ? 'Unlock this slot' : 'Lock this slot'}
            >
              {style && Icon ? (
                <>
                  <div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(135deg, ${style.gradient[0]}, ${style.gradient[1]})` }}
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/20 px-1.5">
                    <Icon size={18} className="text-white" />
                    <span className="text-center text-[10px] font-semibold leading-tight text-white">
                      {style.name}
                    </span>
                  </div>
                  {locked[i] && (
                    <span className="absolute right-1.5 top-1.5 grid h-4 w-4 place-items-center rounded-full bg-magic-600 text-white">
                      <Lock size={9} strokeWidth={3} />
                    </span>
                  )}
                </>
              ) : (
                <span className="flex h-full flex-col items-center justify-center gap-1 text-canvas-300">
                  {rolling ? (
                    <Dices size={16} className="dv-spin-slow" />
                  ) : (
                    <>
                      <Dices size={15} />
                      <span className="text-[10px] font-medium">Spin to fill</span>
                    </>
                  )}
                </span>
              )}
            </button>
          )
        })}
      </div>

      {slots.length === 3 && !rolling && (
        <div className="mt-2.5 flex gap-1.5">
          {slots.map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setStyle(id)}
              className="flex-1 truncate rounded-lg border border-canvas-200 bg-white px-2 py-1.5 text-[11px] font-medium text-canvas-700 transition-colors hover:border-canvas-300 hover:text-canvas-900"
              title={`Use ${AI_STYLES.find((s) => s.id === id)?.name}`}
            >
              Use {AI_STYLES.find((s) => s.id === id)?.name}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
