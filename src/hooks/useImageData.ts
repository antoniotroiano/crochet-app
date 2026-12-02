import { useEffect, useState } from 'react'
import type { PatternImage } from '@/domain/image'
import { fetchImageData } from '@/firebase/imagesRepo'
import { useAuth } from './useAuth'

/** Kleiner Zwischenspeicher (zuletzt benutzt zuerst), damit Blättern und Zurückkehren nicht neu laden. */
const CACHE_SIZE = 12
const cache = new Map<string, string>()

function remember(key: string, data: string) {
  cache.delete(key)
  cache.set(key, data)
  while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value as string)
}

/** Leert den Zwischenspeicher (nach dem Abmelden und in Tests). */
export function clearImageDataCache() {
  cache.clear()
}

interface State {
  key: string | null
  data: string | null
  failed: boolean
}

/**
 * Hauptbild eines Fotos. Das Vorschaubild steht in der Galerie sofort bereit, das Hauptbild kommt erst hier
 * (ein Dokument, rund 300 KB). Alte Fotos tragen es noch selbst; dann gibt es keinen Abruf.
 * `data` ist bis zur Ankunft `null`; `failed` heißt: es gibt keins oder es ließ sich nicht laden.
 */
export function useImageData(patternId: string | undefined, image: PatternImage | undefined) {
  const uid = useAuth().user?.uid ?? null
  const inline = image?.data
  const key = uid && patternId && image ? `${uid}/${patternId}/${image.id}` : null
  const [state, setState] = useState<State>({ key: null, data: null, failed: false })

  useEffect(() => {
    if (!uid || !patternId || !image || !key || inline !== undefined) return
    if (cache.has(key)) return // kommt direkt aus dem Zwischenspeicher (siehe unten)
    let cancelled = false
    fetchImageData(uid, patternId, image.id)
      .then((data) => {
        if (cancelled) return
        if (data !== null) remember(key, data)
        setState({ key, data, failed: data === null })
      })
      .catch((e: unknown) => {
        console.warn('Hauptbild konnte nicht geladen werden', e)
        if (!cancelled) setState({ key, data: null, failed: true })
      })
    return () => {
      cancelled = true
    }
    // `image` ändert sich bei jedem Snapshot; die ID im Schlüssel genügt
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, patternId, key, inline])

  if (inline !== undefined) return { data: inline, failed: false }
  const cached = key ? cache.get(key) : undefined
  if (cached !== undefined) return { data: cached, failed: false }
  const current = key !== null && state.key === key
  return { data: current ? state.data : null, failed: current ? state.failed : false }
}
