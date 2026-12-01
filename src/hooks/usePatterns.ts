import { useEffect, useMemo, useState } from 'react'
import type { Pattern } from '@/domain/pattern'
import { splitTrash } from '@/domain/trash'
import { subscribePatterns } from '@/firebase/patternsRepo'
import { useAuth } from './useAuth'

interface Snapshot {
  uid: string | null
  patterns: Pattern[]
  error: string | null
}

/**
 * Alle Anleitungen der angemeldeten Person, live (Echtzeit-Sync, auch offline aus dem Cache).
 * `patterns` sind die aktiven, `trashed` die im Papierkorb (wiederherstellbar) und `expired` die
 * dort länger als 30 Tage liegenden (werden beim Öffnen des Papierkorbs endgültig gelöscht).
 */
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
  const { active, trashed, expired } = useMemo(
    () => splitTrash(current ? snap.patterns : []),
    [current, snap.patterns],
  )
  return {
    patterns: active,
    trashed,
    expired,
    loading: uid !== null && !current,
    error: current ? snap.error : null,
  }
}
