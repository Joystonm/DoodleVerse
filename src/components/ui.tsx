import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import {
  useEffect,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'

/* ------------------------------------------------------------------ */
/* Button                                                              */
/* ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'magic' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-canvas-900 text-canvas-50 hover:bg-canvas-800 active:bg-canvas-900 disabled:bg-canvas-300 disabled:text-canvas-600',
  secondary:
    'bg-white text-canvas-800 border border-canvas-200 hover:border-canvas-300 hover:bg-canvas-50 active:bg-canvas-100 disabled:text-canvas-400',
  ghost: 'text-canvas-600 hover:bg-canvas-100 hover:text-canvas-900 active:bg-canvas-200 disabled:text-canvas-300',
  magic:
    'bg-magic-600 text-white hover:bg-magic-700 active:bg-magic-700 disabled:bg-magic-200 disabled:text-white/70 shadow-[0_6px_20px_-8px_rgba(124,58,237,0.75)]',
  danger: 'bg-ember-50 text-ember-700 border border-ember-200 hover:bg-ember-100 active:bg-ember-100',
}

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-6 text-[15px] gap-2.5 rounded-xl',
}

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center font-medium transition-colors duration-150 disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

export function IconButton({
  label,
  variant = 'ghost',
  size = 'md',
  className = '',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string; variant?: Variant; size?: Size }) {
  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-11 w-11' : 'h-9 w-9'
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center rounded-lg transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-35 ${VARIANTS[variant]} ${dims} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={`rounded-2xl border border-canvas-200 bg-white shadow-[0_1px_2px_rgba(30,26,21,0.04)] ${className}`}
      {...rest}
    />
  )
}

export function SectionLabel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={`text-[11px] font-semibold uppercase tracking-[0.14em] text-canvas-500 ${className}`}
    >
      {children}
    </div>
  )
}

export function Badge({
  children,
  tone = 'neutral',
  className = '',
}: {
  children: ReactNode
  tone?: 'neutral' | 'ember' | 'magic' | 'jade'
  className?: string
}) {
  const tones = {
    neutral: 'bg-canvas-100 text-canvas-600 border-canvas-200',
    ember: 'bg-ember-50 text-ember-700 border-ember-200',
    magic: 'bg-magic-50 text-magic-700 border-magic-200',
    jade: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${tones[tone]} ${className}`}
    >
      {children}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Modal                                                               */
/* ------------------------------------------------------------------ */

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  wide?: boolean
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [open, onClose])

  if (typeof document === 'undefined') return null

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="absolute inset-0 bg-canvas-900/40 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.985 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            className={`relative max-h-[88vh] w-full overflow-y-auto scrollbar-slim rounded-t-3xl bg-white shadow-float sm:rounded-2xl ${
              wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'
            }`}
            role="dialog"
            aria-modal="true"
            aria-label={title}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-canvas-200 bg-white/95 px-5 py-4 backdrop-blur">
              <h2 className="text-[15px] font-semibold text-canvas-900">{title}</h2>
              <IconButton label="Close" size="sm" onClick={onClose}>
                <X size={16} />
              </IconButton>
            </div>
            <div className="px-5 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}

/* ------------------------------------------------------------------ */
/* Slider                                                              */
/* ------------------------------------------------------------------ */

export function Slider({
  value,
  min,
  max,
  step = 1,
  onChange,
  label,
  format,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  label: string
  format?: (v: number) => string
}) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className="block">
      <div className="mb-1.5 flex items-baseline justify-between">
        <span className="text-xs font-medium text-canvas-600">{label}</span>
        <span className="tabular text-xs text-canvas-500">{format ? format(value) : value}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-canvas-200 accent-canvas-900"
        style={{
          background: `linear-gradient(to right, var(--color-canvas-900) 0%, var(--color-canvas-900) ${pct}%, var(--color-canvas-200) ${pct}%, var(--color-canvas-200) 100%)`,
        }}
      />
    </label>
  )
}
