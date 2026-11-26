import { useObjectUrl } from '../hooks/useGallery'

/** Renders a stored artwork Blob with a graceful loading state. */
export function ArtworkImage({
  blob,
  alt,
  className = '',
}: {
  blob: Blob | null | undefined
  alt: string
  className?: string
}) {
  const url = useObjectUrl(blob)
  if (!url) {
    return <div className={`animate-pulse bg-canvas-200 ${className}`} />
  }
  return <img src={url} alt={alt} loading="lazy" className={className} />
}
