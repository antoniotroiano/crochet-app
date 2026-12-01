import { useEffect, useState } from 'react'
import type { FullImage, PatternImage } from '@/domain/image'
import { migrateLegacyImages, subscribeImages } from '@/firebase/imagesRepo'
import { useAuth } from './useAuth'

interface Snapshot {
  key: string | null
  images: PatternImage[]
  error: string | null
}

/** Alte Fotos, die gerade umgezogen werden oder schon umgezogen sind (je Foto, über alle Hooks hinweg). */
const moved = new Set<string>()

/**
 * Fotos einer Anleitung, live (aus dem Cache auch offline), ohne Hauptbilder. Fotos im alten Format
 * (Hauptbild im selben Dokument) werden dabei einmalig in das neue Format umgezogen.
 */
export function usePatternImages(patternId: string | undefined) {
  const uid = useAuth().user?.uid ?? null
  const key = uid && patternId ? `${uid}/${patternId}` : null
  const [snap, setSnap] = useState<Snapshot>({ key: null, images: [], error: null })

  useEffect(() => {
    if (!uid || !patternId || !key) return
    return subscribeImages(
      uid,
      patternId,
      (images) => setSnap({ key, images, error: null }),
      (error) => setSnap({ key, images: [], error }),
    )
  }, [uid, patternId, key])

  const current = key !== null && snap.key === key

  const legacy = snap.images.filter((i): i is FullImage => i.data !== undefined)
  const legacyIds = legacy.map((i) => i.id).join(',')
  useEffect(() => {
    if (!uid || !patternId || !key || !current) return
    const todo = legacy.filter((i) => !moved.has(`${key}/${i.id}`))
    if (todo.length === 0) return
    const ids = todo.map((i) => `${key}/${i.id}`)
    ids.forEach((id) => moved.add(id))
    migrateLegacyImages(uid, patternId, todo).catch((e: unknown) => {
      console.warn('Alte Fotos konnten nicht umgezogen werden', e)
      ids.forEach((id) => moved.delete(id)) // beim nächsten Öffnen erneut versuchen
    })
    // `legacy` ändert sich bei jedem Snapshot; die IDs genügen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, patternId, key, current, legacyIds])

  return {
    images: current ? snap.images : [],
    loading: key !== null && !current,
    error: current ? snap.error : null,
  }
}
