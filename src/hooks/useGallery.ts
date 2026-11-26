import { useCallback, useEffect, useState } from 'react'
import type { StoredArtwork } from '../types'
import { listArtworks } from '../lib/db'

/** Load every saved artwork, newest first. */
export function useArtworks() {
  const [artworks, setArtworks] = useState<StoredArtwork[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const items = await listArtworks()
      setArtworks(items)
    } catch (err) {
      console.error('Could not load the gallery', err)
      setArtworks([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return { artworks, loading, refresh }
}

/** Create (and clean up) an object URL for a Blob. */
export function useObjectUrl(blob: Blob | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return url
}
