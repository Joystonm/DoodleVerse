import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Download,
  KeyRound,
  Palette,
  RefreshCw,
  Save,
  Shuffle,
  Sparkles,
  WandSparkles,
} from 'lucide-react'
import { ComparisonSlider } from '../components/ComparisonSlider'
import { VariationGallery } from '../components/VariationGallery'
import { StyleGallery } from '../components/StyleGallery'
import { TransformOverlay } from '../components/TransformOverlay'
import { Badge, Button, Card, SectionLabel } from '../components/ui'
import { useStudio, EXPORT_WIDTH, EXPORT_HEIGHT } from '../state/StudioContext'
import { compositeArtwork, downloadCanvas, renderDrawingCanvas } from '../lib/exporter'
import { base64ToBlob, downloadBlob, downloadUrl, estimateCost, getArea, getModel } from '../lib/imageApi'
import { limitMessage } from '../lib/usageLimit'
import { AI_STYLES, getStyle } from '../data/aiStyles'
import type { AiStyleId } from '../types'

export default function ResultPage() {
  const navigate = useNavigate()
  const {
    theme,
    themeOptions,
    strokes,
    variations,
    styleId,
    generate,
    generating,
    generationProgress,
    generationLabel,
    generationPhase,
    generationError,
    saveToGallery,
    clearVariations,
    usage,
  } = useStudio()

  /** True once the day's allowance is used up. */
  const exhausted = usage !== null && !usage.allowed

  const [showStyles, setShowStyles] = useState(false)
  const [busy, setBusy] = useState(false)
  /** Which result the comparison slider is showing. */
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const originalUrl = useMemo(() => {
    const canvas = compositeArtwork(theme, themeOptions, strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
    return canvas.toDataURL('image/png')
  }, [theme, themeOptions, strokes])

  const drawingUrl = useMemo(() => {
    const canvas = renderDrawingCanvas(strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
    return canvas.toDataURL('image/png')
  }, [strokes])

  /**
   * The results that actually produced an image, oldest first.
   *
   * A regeneration *appends* to the list, so the newest result is the one the
   * user is waiting for — the comparison must follow it, not stay pinned to
   * the very first generation.
   */
  const successful = useMemo(
    () => variations.filter((v) => !v.error && (v.b64 || v.url)),
    [variations],
  )

  /** The selected result, falling back to the most recent one. */
  const best = useMemo(() => {
    if (successful.length === 0) return undefined
    return successful.find((v) => v.id === selectedId) ?? successful[successful.length - 1]
  }, [successful, selectedId])

  const generatedUrl = best ? (best.b64 ? `data:image/png;base64,${best.b64}` : best.url) : undefined

  const regenerate = async (styles: AiStyleId[]) => {
    setBusy(true)
    const ok = await generate(styles, 1)
    setBusy(false)
    // Follow the result that just arrived.
    if (ok) setSelectedId(null)
  }

  const downloadAll = async () => {
    for (const v of variations) {
      if (v.b64) downloadBlob(base64ToBlob(v.b64), `doodlevelse-${v.styleId}-${v.id}.png`)
      else if (v.url) await downloadUrl(v.url, `doodlevelse-${v.styleId}-${v.id}.png`)
    }
  }

  const downloadOriginal = () => {
    const canvas = compositeArtwork(theme, themeOptions, strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
    downloadCanvas(canvas, `doodlevelse-original-${Date.now()}.png`)
  }

  const hasResults = variations.length > 0

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={() => navigate('/studio')}
        className="inline-flex items-center gap-1.5 text-[13px] font-medium text-canvas-500 transition-colors hover:text-canvas-900"
      >
        <ArrowLeft size={14} />
        Back to the studio
      </button>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <SectionLabel>AI result</SectionLabel>
          <h1 className="mt-1.5 font-display text-4xl text-canvas-900 sm:text-5xl">
            {hasResults ? 'Your drawing, transformed' : 'No transformation yet'}
          </h1>
          <p className="mt-2 max-w-2xl text-[14px] text-canvas-600">
            {hasResults
              ? 'Compare the original with the generated artwork, pick a favourite, or try another style entirely.'
              : 'Generate an interpretation from the studio to see it here.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={downloadOriginal} disabled={strokes.length === 0}>
            <Download size={14} />
            Original PNG
          </Button>
          <Button variant="secondary" onClick={() => void downloadAll()} disabled={!hasResults}>
            <Download size={14} />
            Download all
          </Button>
          <Button variant="secondary" onClick={() => saveToGallery()} disabled={strokes.length === 0}>
            <Save size={14} />
            Save to gallery
          </Button>
        </div>
      </div>

      {generationError && (
        <div className="mt-6 flex flex-wrap items-start gap-3 rounded-xl border border-ember-200 bg-ember-50 px-4 py-3">
          <p className="min-w-0 flex-1 text-[13px] text-ember-900">
            <span className="font-semibold">{generationError.title}.</span>{' '}
            <span className="text-ember-700">{generationError.detail}</span>
          </p>
          <Button
            size="sm"
            variant={generationError.needsKey ? 'primary' : 'secondary'}
            onClick={() =>
              generationError.needsKey
                ? window.dispatchEvent(new CustomEvent('dv:settings'))
                : void regenerate([styleId])
            }
          >
            {generationError.needsKey ? <KeyRound size={13} /> : <RefreshCw size={13} />}
            {generationError.needsKey ? 'Add API key' : 'Retry'}
          </Button>
        </div>
      )}

      {/* Comparison */}
      <div className="mt-8 grid gap-5 lg:grid-cols-[1.25fr_1fr]">
        <Card className="overflow-hidden p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <SectionLabel>Original vs generated</SectionLabel>
            <Badge tone="magic">
              <Sparkles size={10} />
              {best ? best.styleName : 'No result'}
            </Badge>
          </div>

          {generatedUrl ? (
            <ComparisonSlider original={originalUrl} generated={generatedUrl} />
          ) : (
            <div className="flex aspect-[4/3] items-center justify-center rounded-2xl border border-dashed border-canvas-300 bg-canvas-50">
              <div className="text-center">
                <WandSparkles size={24} className="mx-auto mb-2 text-canvas-300" />
                <p className="text-[13px] font-medium text-canvas-600">Nothing generated yet</p>
                <Button variant="primary" size="sm" className="mt-4" onClick={() => navigate('/studio')}>
                  Open the studio
                </Button>
              </div>
            </div>
          )}

          <p className="mt-3 text-center text-[11px] text-canvas-400">
            Drag the handle to wipe between your sketch and the generated artwork.
            {successful.length > 1 && ' Pick any result below to compare it.'}
          </p>
        </Card>

        <div className="space-y-4">
          <Card className="p-4">
            <SectionLabel>Change the style</SectionLabel>
            <p className="mt-1 text-[13px] text-canvas-500">
              Pick another direction and generate a fresh interpretation of the same sketch.
            </p>

            <div className="mt-3 max-h-[260px] overflow-y-auto pr-1 scrollbar-slim">
              <StyleGallery compact />
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                variant="magic"
                onClick={() => void regenerate([styleId])}
                disabled={busy || generating || strokes.length === 0 || exhausted}
              >
                <RefreshCw size={14} className={busy ? 'dv-spin-slow' : ''} />
                Regenerate in {getStyle(styleId).name}
              </Button>
              <Button variant="secondary" onClick={() => setShowStyles((s) => !s)}>
                <Palette size={14} />
                {showStyles ? 'Hide styles' : 'Browse styles'}
              </Button>
            </div>

            {usage && (
              <p className="mt-2.5 text-[11px] text-canvas-400">
                {usage.remaining} of {usage.limit} generations left today
                {exhausted ? ` · ${limitMessage(usage)}` : ''}
              </p>
            )}

            <p className="mt-2.5 text-[11px] text-canvas-400">
              Estimated cost per request: ${estimateCost({ model: getModel(), area: getArea(), n: 3 }).toFixed(3)} ·
              list price, before your own discount.
            </p>
          </Card>

          <Card className="p-4">
            <SectionLabel>Style roulette</SectionLabel>
            <p className="mt-1 text-[13px] text-canvas-500">
              Three random styles, three very different results.
            </p>
            <Button
              variant="secondary"
              className="mt-3"
              disabled={busy || generating || strokes.length === 0 || exhausted}
              onClick={() => {
                const picks = AI_STYLES.filter((s) => s.id !== styleId)
                  .sort(() => Math.random() - 0.5)
                  .slice(0, 3)
                  .map((s) => s.id)
                void regenerate(picks)
              }}
            >
              <Shuffle size={14} />
              Generate 3 random styles
            </Button>
          </Card>
        </div>
      </div>

      {/* Variations */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <SectionLabel>Interpretations</SectionLabel>
            <h2 className="mt-1.5 font-display text-2xl text-canvas-900">
              {variations.length} result{variations.length === 1 ? '' : 's'}
            </h2>
          </div>
          {variations.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                clearVariations()
              }}
            >
              Clear results
            </Button>
          )}
        </div>
        <div className="mt-4">
          <VariationGallery
            variations={variations}
            selectedId={best?.id ?? null}
            onSelect={(v) => setSelectedId(v.id)}
          />
        </div>
      </section>

      {/* Raw drawing */}
      <section className="mt-10">
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <SectionLabel>Your original sketch</SectionLabel>
              <p className="mt-1 text-[13px] text-canvas-500">
                Saved as a transparent PNG — the ink only, with no paper texture.
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                const canvas = renderDrawingCanvas(strokes, EXPORT_WIDTH, EXPORT_HEIGHT)
                downloadCanvas(canvas, `doodlevelse-sketch-${Date.now()}.png`)
              }}
              disabled={strokes.length === 0}
            >
              <Download size={13} />
              Transparent PNG
            </Button>
          </div>
          <div className="mt-3 flex justify-center rounded-xl border border-canvas-200 checkerboard p-4">
            <img
              src={drawingUrl}
              alt="Your original sketch"
              className="max-h-[320px] w-auto rounded-lg mix-blend-multiply"
            />
          </div>
        </Card>
      </section>

      <TransformOverlay
        open={generating}
        progress={generationProgress}
        label={generationLabel}
        phase={generationPhase}
        title="Regenerating"
      />
    </div>
  )
}
