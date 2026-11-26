/**
 * Local artwork persistence.
 *
 * Artwork is stored in IndexedDB because the PNG blobs are far too large for
 * localStorage. Everything stays on the device — there is no server.
 */

import type { StoredArtwork } from '../types'

const DB_NAME = 'doodlevelse'
const DB_VERSION = 1
const STORE_ARTWORKS = 'artworks'
const STORE_META = 'meta'

let dbPromise: Promise<IDBDatabase> | null = null

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available in this browser'))
      return
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_ARTWORKS)) {
        const store = db.createObjectStore(STORE_ARTWORKS, { keyPath: 'id' })
        store.createIndex('createdAt', 'createdAt')
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Could not open the local database'))
  })
  return dbPromise
}

function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(store, mode)
        const request = fn(transaction.objectStore(store))
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(request.error ?? new Error('Database request failed'))
      }),
  )
}

/* ------------------------------------------------------------------ */
/* Artworks                                                            */
/* ------------------------------------------------------------------ */

export function saveArtwork(artwork: StoredArtwork): Promise<string> {
  return tx(STORE_ARTWORKS, 'readwrite', (store) => store.put(artwork) as IDBRequest<IDBValidKey>).then(() => artwork.id)
}

export function getArtwork(id: string): Promise<StoredArtwork | undefined> {
  return tx<StoredArtwork | undefined>(STORE_ARTWORKS, 'readonly', (store) => store.get(id))
}

export function listArtworks(): Promise<StoredArtwork[]> {
  return tx<StoredArtwork[]>(STORE_ARTWORKS, 'readonly', (store) => store.getAll()).then((items) =>
    items.sort((a, b) => b.createdAt - a.createdAt),
  )
}

export function deleteArtwork(id: string): Promise<void> {
  return tx(STORE_ARTWORKS, 'readwrite', (store) => store.delete(id)).then(() => undefined)
}

export function countArtworks(): Promise<number> {
  return tx<number>(STORE_ARTWORKS, 'readonly', (store) => store.count())
}

/* ------------------------------------------------------------------ */
/* Meta store — small key/value records                                */
/* ------------------------------------------------------------------ */

export function setMeta<T>(key: string, value: T): Promise<void> {
  return tx(STORE_META, 'readwrite', (store) => store.put({ key, value }) as IDBRequest<IDBValidKey>).then(() => undefined)
}

export function getMeta<T>(key: string): Promise<T | undefined> {
  return tx<{ key: string; value: T } | undefined>(STORE_META, 'readonly', (store) => store.get(key)).then((row) => row?.value)
}

/* ------------------------------------------------------------------ */
/* Studio session                                                      */
/* ------------------------------------------------------------------ */

/**
 * The in-progress session — the drawing, the theme, the style and the
 * variations produced so far. Saved on every change so a refresh (or a
 * closed tab) never costs the player a paid generation.
 */
export const SESSION_KEY = 'session'

export function saveSession<T>(value: T): Promise<void> {
  return setMeta(SESSION_KEY, value)
}

export function loadSession<T>(): Promise<T | undefined> {
  return getMeta<T>(SESSION_KEY)
}

export function clearSession(): Promise<void> {
  return tx(STORE_META, 'readwrite', (store) => store.delete(SESSION_KEY)).then(() => undefined)
}
