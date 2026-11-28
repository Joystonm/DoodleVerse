import { AnimatePresence, motion } from 'framer-motion'
import { AlertCircle, Download, Expand, Heart, RefreshCw, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { Variation } from '../state/StudioContext'
import { downloadBlob, downloadUrl, base64ToBlob } from '../lib/imageApi'
import { Button } from './ui'

export function VariationGallery({
  variations,
  onRetry,
  retryLabel = 'Retry',
  selectedId,
  onSelect,
}: {
  variations: Variation[]
  onRetry?: (variation: Variation) => void
  retryLabel?: string
  /** The variation currently shown in the comparison view. */
  selectedId?: string | null
  /** When provided, clicking a result selects it instead of opening it. */
  onSelect?: (variation: Variation) => void
}) {
  const [lightbox, setLightbox] = useState<Variation | null>(null)
  const [favorite, setFavorite] = useState<string | null>(null)
  const [loaded, setLoaded] = useState<Record<string, boolean>>({})

  useEffect(() => {
    if (lightbox) {
      const onKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') setLightbox(null)
      }
      document.addEventListener('keydown', onKey)
      return () => document.removeEventListener('keydown', onKey)
    }
  }, [lightbox])

  const srcOf = (v: Variation): string | undefined => {
    if (v.b64) return `data:image/png;base64,${v.b64}`
    return v.url
  }

  const download = async (v: Variation) => {
    const name = `doodlevelse-${v.styleId}-${v.id}.png`
    if (v.b64) {
      downloadBlob(base64ToBlob(v.b64), name)
      return
    }
    if (v.url) await downloadUrl(v.url, name)
  }

  if (variations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-canvas-300 bg-white/60 px-6 py-12 text-center">
        <Sparkles size={22} className="mx-auto mb-3 text-canvas-300" />
        <p className="text-sm font-medium text-canvas-700">No transformations yet</p>
        <p className="mt-1 text-[13px] text-canvas-500">
          Draw something, pick a style, then hit Magic Transform.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {variations.map((v, index) => {
          const src = srcOf(v)
          const failed = Boolean(v.error)
          const selected = selectedId != null && selectedId === v.id
          return (
            <motion.div
              key={v.id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.07, 0.4), type: 'spring', stiffness: 260, damping: 26 }}
              className={`group overflow-hidden rounded-2xl border bg-white transition-shadow ${
                selected
                  ? 'border-canvas-900 shadow-[0_10px_28px_-14px_rgba(30,26,21,0.55)] ring-2 ring-canvas-900/85'
                  : 'border-canvas-200 hover:border-canvas-300'
              }`}
            >
              <div className="relative aspect-square overflow-hidden bg-canvas-100">
                {failed ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 bg-ember-50 px-4 text-center">
                    <AlertCircle size={22} className="text-ember-500" />
                    <p className="text-[12px] font-medium text-ember-800">Could not generate</p>
                    <p className="text-[11px] leading-snug text-ember-600">{v.error?.message}</p>
                    {onRetry && (
                      <Button size="sm" variant="secondary" className="mt-1" onClick={() => onRetry(v)}>
                        <RefreshCw size={12} />
                        {retryLabel}
                      </Button>
                    )}
                  </div>
                ) : src ? (
                  <>
                    {!loaded[v.id] && <div className="dv-shimmer absolute inset-0 bg-canvas-200" />}
                    <button
                      type="button"
                      onClick={() => (onSelect ? onSelect(v) : setLightbox(v))}
                      className="absolute inset-0 block h-full w-full cursor-pointer"
                      aria-label={
                        onSelect
                          ? `Compare the ${v.styleName} interpretation`
                          : `View ${v.styleName} interpretation larger`
                      }
                    >
                      <img
                        src={src}
                        alt={`${v.styleName} interpretation`}
                        onLoad={() => setLoaded((l) => ({ ...l, [v.id]: true }))}
                        className={`h-full w-full object-cover transition-opacity duration-500 ${
                          loaded[v.id] ? 'opacity-100' : 'opacity-0'
                        }`}
                      />
                    </button>

                    {selected && (
                      <span className="pointer-events-none absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-canvas-900 px-2.5 py-1 text-[10px] font-semibold text-white shadow">
                        <Sparkles size={10} />
                        Comparing
                      </span>
                    )}

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
                    {/*
                      The action bar sits above the image button — otherwise the
                      inset button underneath swallows every click and the
                      controls never fire.
                    */}
                    <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-2 p-2.5 opacity-0 transition-opacity duration-200 focus-within:opacity-100 group-hover:opacity-100">
                      <span className="rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur">
                        {v.styleName}
                      </span>
                      <div className="flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => setFavorite(favorite === v.id ? null : v.id)}
                          title="Mark as favourite"
                          aria-label="Mark as favourite"
                          className={`grid h-8 w-8 place-items-center rounded-lg backdrop-blur transition-colors ${
                            favorite === v.id
                              ? 'bg-ember-500 text-white'
                              : 'bg-black/45 text-white hover:bg-black/65'
                          }`}
                        >
                          <Heart size={14} fill={favorite === v.id ? 'currentColor' : 'none'} />
                        </button>
                        <button
                          type="button"
                          onClick={() => download(v)}
                          title="Download"
                          aria-label="Download this interpretation"
                          className="grid h-8 w-8 place-items-center rounded-lg bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
                        >
                          <Download size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setLightbox(v)}
                          title="View larger"
                          aria-label="View this interpretation larger"
                          className="grid h-8 w-8 place-items-center rounded-lg bg-black/45 text-white backdrop-blur transition-colors hover:bg-black/65"
                        >
                          <Expand size={14} />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="dv-shimmer h-full w-full bg-canvas-200" />
                )}
              </div>
              <div className="flex items-center justify-between px-3 py-2">
                <span className="text-[11px] font-medium text-canvas-600">{v.styleName}</span>
                <div className="flex items-center gap-2">
                  {onSelect && (
                    <button
                      type="button"
                      onClick={() => onSelect(v)}
                      className="text-[11px] font-medium text-canvas-500 transition-colors hover:text-canvas-900"
                    >
                      {selected ? 'Comparing' : 'Compare'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => download(v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-canvas-500 transition-colors hover:text-canvas-900"
                  >
                    <Download size={11} /> PNG
                  </button>
                </div>
              </div>
            </motion.div>
          )
        })}
      </div>

      <AnimatePresence>
        {lightbox && srcOf(lightbox) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-canvas-950/90 p-4 backdrop-blur-sm"
            onClick={() => setLightbox(null)}
          >
            <motion.div
              initial={{ scale: 0.94 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.96 }}
              className="relative max-h-[88vh] w-full max-w-3xl overflow-hidden rounded-2xl bg-canvas-900"
              onClick={(e) => e.stopPropagation()}
            >
              <img src={srcOf(lightbox)} alt="" className="max-h-[82vh] w-full object-contain" />
              <div className="flex items-center justify-between gap-3 border-t border-white/10 px-4 py-3">
                <span className="text-[13px] font-medium text-white">{lightbox.styleName}</span>
                <div className="flex gap-2">
                  <Button size="sm" variant="secondary" onClick={() => download(lightbox)}>
                    <Download size={13} /> Download
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => setLightbox(null)}>
                    Close
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
