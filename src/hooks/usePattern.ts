import { useEffect, useState } from 'react'
import type { Pattern } from '@/domain/pattern'
import { subscribePattern } from '@/firebase/patternsRepo'
import { useAuth } from './useAuth'

interface Snapshot {
  key: string | null
  pattern: Pattern | null
  error: string | null
}

/** Eine Anleitung, live. `pattern === null` und `loading === false` heißt: nicht gefunden. */
export function usePattern(id: string | undefined) {
  const uid = useAuth().user?.uid ?? null
  const key = uid && id ? `${uid}/${id}` : null
  const [snap, setSnap] = useState<Snapshot>({ key: null, pattern: null, error: null })

  useEffect(() => {
    if (!uid || !id || !key) return
    return subscribePattern(
      uid,
      id,
      (pattern) => setSnap({ key, pattern, error: null }),
      (error) => setSnap({ key, pattern: null, error }),
    )
  }, [uid, id, key])

  const current = key !== null && snap.key === key
  return {
    pattern: current ? snap.pattern : null,
    loading: key !== null && !current,
    error: current ? snap.error : null,
  }
}
