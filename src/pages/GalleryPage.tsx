import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  CalendarDays,
  Download,
  Image as ImageIcon,
  LayoutGrid,
  Palette,
  PencilRuler,
  RefreshCw,
  Sparkles,
  Trash2,
  WandSparkles,
} from 'lucide-react'
import { ArtworkImage } from '../components/ArtworkImage'
import { ComparisonSlider } from '../components/ComparisonSlider'
import { useArtworks, useObjectUrl } from '../hooks/useGallery'
import { Badge, Button, Card, Modal, SectionLabel } from '../components/ui'
import { deleteArtwork } from '../lib/db'
import { downloadBlob } from '../lib/imageApi'
import { useStudio } from '../state/StudioContext'
import { getTheme } from '../data/canvasThemes'
import { getStyle } from '../data/aiStyles'
import type { StoredArtwork } from '../types'

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  })
}

export default function GalleryPage() {
  const navigate = useNavigate()
  const { artworks, loading, refresh } = useArtworks()
  const { loadArtwork, setStyle } = useStudio()
  const [open, setOpen] = useState<StoredArtwork | null>(null)
  const [confirmDelete, setConfirmDelete] = useState<StoredArtwork | null>(null)

  const total = useMemo(
    () => artworks.reduce((sum, a) => sum + 1 + a.artworkBlobs.length, 0),
    [artworks],
  )

  const recreate = (artwork: StoredArtwork) => {
    loadArtwork({
      themeId: artwork.themeId,
      themeOptions: {},
      strokes: artwork.strokes ?? [],
      styleId: artwork.styleId,
    })
    setOpen(null)
    navigate('/studio')
  }

  const recreateWithStyle = (artwork: StoredArtwork, styleId: StoredArtwork['styleId']) => {
    loadArtwork({
      themeId: artwork.themeId,
      themeOptions: {},
      strokes: artwork.strokes ?? [],
      styleId,
    })
    setOpen(null)
    navigate('/studio')
  }

  const remove = async (artwork: StoredArtwork) => {
    try {
      await deleteArtwork(artwork.id)
      await refresh()
    } finally {
      setConfirmDelete(null)
      setOpen(null)
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6 sm:py-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <SectionLabel>My gallery</SectionLabel>
          <h1 className="mt-2 font-display text-4xl text-canvas-900 sm:text-5xl">Everything you have made</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-canvas-600">
            Your original sketch and every generated interpretation, side by side with the canvas and style that
            produced them. Stored on this device in IndexedDB — nothing leaves your browser.
          </p>
        </div>
        {artworks.length > 0 && (
          <div className="flex items-center gap-2 text-[12px] text-canvas-500">
            <LayoutGrid size={14} />
            {artworks.length} piece{artworks.length === 1 ? '' : 's'} · {total} image{total === 1 ? '' : 's'}
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-[4/3] animate-pulse rounded-2xl bg-canvas-200" />
          ))}
        </div>
      ) : artworks.length === 0 ? (
        <Card className="mt-10 px-6 py-16 text-center">
          <ImageIcon size={26} className="mx-auto text-canvas-300" />
          <p className="mt-3 font-display text-2xl text-canvas-900">Your gallery is empty</p>
          <p className="mx-auto mt-2 max-w-sm text-[13px] text-canvas-500">
            Draw something and press Save. Your sketch and its AI interpretations will be kept here for good.
          </p>
          <Button variant="primary" className="mt-5" onClick={() => navigate('/studio')}>
            <PencilRuler size={15} />
            Open the studio
          </Button>
        </Card>
      ) : (
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {artworks.map((artwork, i) => (
            <ArtworkCard
              key={artwork.id}
              artwork={artwork}
              index={i}
              onOpen={() => setOpen(artwork)}
              onDelete={() => setConfirmDelete(artwork)}
            />
          ))}
        </div>
      )}

      {/* Detail modal */}
      <ArtworkDetail
        artwork={open}
        onClose={() => setOpen(null)}
        onRecreate={() => open && recreate(open)}
        onRecreateWithStyle={(styleId) => open && recreateWithStyle(open, styleId)}
        onDelete={() => open && setConfirmDelete(open)}
        onSetStyle={setStyle}
      />

      {/* Delete confirmation */}
      <Modal open={Boolean(confirmDelete)} onClose={() => setConfirmDelete(null)} title="Delete this piece?">
        <p className="text-[14px] leading-relaxed text-canvas-600">
          &ldquo;{confirmDelete?.title}&rdquo; and all of its generated variations will be removed from this
          device. This cannot be undone.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirmDelete(null)}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => confirmDelete && void remove(confirmDelete)}>
            <Trash2 size={14} />
            Delete permanently
          </Button>
        </div>
      </Modal>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

function ArtworkCard({
  artwork,
  index,
  onOpen,
  onDelete,
}: {
  artwork: StoredArtwork
  index: number
  onOpen: () => void
  onDelete: () => void
}) {
  const cover =
    artwork.artworkBlobs[artwork.favoriteIndex ?? 0] ?? artwork.compositeBlob ?? artwork.drawingBlob

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(index * 0.03, 0.3), duration: 0.35 }}
      className="group overflow-hidden rounded-2xl border border-canvas-200 bg-white transition-shadow hover:shadow-[0_14px_34px_-18px_rgba(30,26,21,0.4)]"
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-[4/3] w-full overflow-hidden bg-canvas-200"
      >
        <ArtworkImage
          blob={cover}
          alt={artwork.title}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
        />
        {artwork.artworkBlobs.length > 0 && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-black/50 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
            <Sparkles size={10} />
            {artwork.artworkBlobs.length} generated
          </span>
        )}
        {artwork.challenge && (
          <span className="absolute bottom-2.5 left-2.5 rounded-full bg-black/50 px-2 py-1 text-[10px] font-medium text-white backdrop-blur">
            {artwork.challenge.prompt}
          </span>
        )}
      </button>

      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="min-w-0 truncate text-[14px] font-semibold text-canvas-900">{artwork.title}</h3>
          <button
            type="button"
            aria-label={`Delete ${artwork.title}`}
            onClick={onDelete}
            className="shrink-0 rounded-md p-1 text-canvas-300 opacity-0 transition-all hover:bg-ember-50 hover:text-ember-600 focus-visible:opacity-100 group-hover:opacity-100"
          >
            <Trash2 size={14} />
          </button>
        </div>

        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">
            <Palette size={10} />
            {artwork.themeName}
          </Badge>
          <Badge tone="magic">
            <WandSparkles size={10} />
            {artwork.styleName}
          </Badge>
        </div>

        <p className="mt-2 flex items-center gap-1.5 text-[11px] text-canvas-400">
          <CalendarDays size={11} />
          {formatDate(artwork.createdAt)}
        </p>
      </div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Detail                                                              */
/* ------------------------------------------------------------------ */

function ArtworkDetail({
  artwork,
  onClose,
  onRecreate,
  onRecreateWithStyle,
  onDelete,
  onSetStyle,
}: {
  artwork: StoredArtwork | null
  onClose: () => void
  onRecreate: () => void
  onRecreateWithStyle: (styleId: StoredArtwork['styleId']) => void
  onDelete: () => void
  onSetStyle: (id: StoredArtwork['styleId']) => void
}) {
  const originalUrl = useObjectUrl(artwork?.compositeBlob ?? artwork?.drawingBlob)
  const generated = artwork?.artworkBlobs[artwork.favoriteIndex ?? 0] ?? artwork?.artworkBlobs[0]
  const generatedUrl = useObjectUrl(generated)
  const [showCompare, setShowCompare] = useState(false)

  const theme = artwork ? getTheme(artwork.themeId) : null
  const style = artwork ? getStyle(artwork.styleId) : null

  return (
    <Modal open={Boolean(artwork)} onClose={onClose} title={artwork?.title ?? ''} wide>
      {artwork && (
        <div className="space-y-6">
          {/* Image area */}
          <div className="overflow-hidden rounded-2xl border border-canvas-200 bg-canvas-100">
            {showCompare && originalUrl && generatedUrl ? (
              <ComparisonSlider original={originalUrl} generated={generatedUrl} />
            ) : generatedUrl ? (
              <ArtworkImage blob={generated} alt={artwork.title} className="w-full object-contain" />
            ) : originalUrl ? (
              <div className="checkerboard p-4">
                <ArtworkImage
                  blob={artwork.compositeBlob ?? artwork.drawingBlob}
                  alt={artwork.title}
                  className="mx-auto max-h-[420px] w-auto"
                />
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowCompare((s) => !s)}
              disabled={!generatedUrl || !originalUrl}
            >
              <RefreshCw size={13} />
              {showCompare ? 'Show artwork' : 'Compare with original'}
            </Button>
            {artwork.compositeBlob && (
              <Button
                variant="secondary"
                size="sm"
                onClick={() => downloadBlob(artwork.compositeBlob!, `doodlevelse-${artwork.id}-original.png`)}
              >
                <Download size={13} />
                Original PNG
              </Button>
            )}
            <Button
              variant="secondary"
              size="sm"
              onClick={() => downloadBlob(artwork.drawingBlob, `doodlevelse-${artwork.id}-sketch.png`)}
            >
              <Download size={13} />
              Transparent sketch
            </Button>
            {artwork.artworkBlobs.map((blob, i) => (
              <Button
                key={i}
                variant="secondary"
                size="sm"
                onClick={() => downloadBlob(blob, `doodlevelse-${artwork.id}-${i + 1}.png`)}
              >
                <Download size={13} />
                {artwork.artworkBlobs.length > 1 ? `Variation ${i + 1}` : 'Generated PNG'}
              </Button>
            ))}
            <Button variant="primary" size="sm" onClick={onRecreate}>
              <PencilRuler size={13} />
              Recreate in studio
            </Button>
            <Button variant="danger" size="sm" onClick={onDelete}>
              <Trash2 size={13} />
              Delete
            </Button>
          </div>

          {/* Metadata */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border border-canvas-200 p-4">
              <SectionLabel>Details</SectionLabel>
              <dl className="mt-2.5 space-y-1.5 text-[12px]">
                <Row label="Canvas" value={artwork.themeName} hint={theme?.tagline} />
                <Row label="Style" value={artwork.styleName} hint={style?.short} />
                <Row label="Created" value={formatDate(artwork.createdAt)} />
                <Row label="Variations" value={String(artwork.artworkBlobs.length)} />
                {artwork.challenge && (
                  <Row
                    label="Challenge"
                    value={artwork.challenge.prompt}
                    hint={`${artwork.challenge.difficulty} · ${artwork.challenge.dateKey}`}
                  />
                )}
              </dl>
            </div>

            <div className="rounded-xl border border-canvas-200 p-4">
              <SectionLabel>Transform again</SectionLabel>
              <p className="mt-1.5 text-[12px] leading-relaxed text-canvas-500">
                Reopen this sketch in the studio and send it through a different style.
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {(['cartoon3d', 'anime', 'watercolorPainting', 'pixelArt', 'cyberpunk', 'oilPainting'] as const).map(
                  (id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onSetStyle(id)
                        onRecreateWithStyle(id)
                      }}
                      className="rounded-lg border border-canvas-200 px-2.5 py-1.5 text-[11px] font-medium text-canvas-700 transition-colors hover:border-canvas-900 hover:bg-canvas-50"
                    >
                      {getStyle(id).name}
                    </button>
                  ),
                )}
              </div>
            </div>
          </div>

          {/* All variations */}
          {artwork.artworkBlobs.length > 1 && (
            <div>
              <SectionLabel>All variations</SectionLabel>
              <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {artwork.artworkBlobs.map((blob, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => downloadBlob(blob, `doodlevelse-${artwork.id}-${i + 1}.png`)}
                    className="group relative overflow-hidden rounded-xl border border-canvas-200 bg-canvas-100"
                  >
                    <ArtworkImage blob={blob} alt={`Variation ${i + 1}`} className="aspect-[4/3] w-full object-cover" />
                    <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent px-2.5 py-2 text-left text-[11px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                      <Download size={11} className="mr-1 inline" />
                      Download
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

function Row({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0 text-canvas-500">{label}</dt>
      <dd className="min-w-0 text-right font-medium text-canvas-900">
        {value}
        {hint && <span className="mt-0.5 block text-[11px] font-normal text-canvas-400">{hint}</span>}
      </dd>
    </div>
  )
}
