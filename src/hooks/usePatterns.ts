import { useEffect, useState } from 'react'
import type { Pattern } from '@/domain/pattern'
import { subscribePatterns } from '@/firebase/patternsRepo'
import { useAuth } from './useAuth'

interface Snapshot {
  uid: string | null
  patterns: Pattern[]
  error: string | null
}

/** Alle Anleitungen der angemeldeten Person, live (Echtzeit-Sync, auch offline aus dem Cache). */
export function usePatterns() {
  const uid = useAuth().user?.uid ?? null
  const [snap, setSnap] = useState<Snapshot>({ uid: null, patterns: [], error: null })

  useEffect(() => {
    if (!uid) return
    return subscribePatterns(
      uid,
      (patterns) => setSnap({ uid, patterns, error: null }),
      (error) => setSnap({ uid, patterns: [], error }),
    )
  }, [uid])

  const current = uid !== null && snap.uid === uid
  return {
    patterns: current ? snap.patterns : [],
    loading: uid !== null && !current,
    error: current ? snap.error : null,
  }
}
