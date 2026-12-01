import { useEffect, useState } from 'react'
import type { PatternImage } from '@/domain/image'
import { subscribeImages } from '@/firebase/imagesRepo'
import { useAuth } from './useAuth'

interface Snapshot {
  key: string | null
  images: PatternImage[]
  error: string | null
}

/** Fotos einer Anleitung, live (aus dem Cache auch offline). */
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
  return {
    images: current ? snap.images : [],
    loading: key !== null && !current,
    error: current ? snap.error : null,
  }
}
