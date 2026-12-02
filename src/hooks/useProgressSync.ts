import { useCallback, useEffect, useRef, useState } from 'react'
import type { Pattern, Progress } from '@/domain/pattern'
import { updateProgress } from '@/firebase/patternsRepo'
import { awaitIfOnline } from '@/lib/online'
import { useAuth } from './useAuth'

export const PROGRESS_DEBOUNCE_MS = 300

interface Local {
  progress: Progress
  /** Es gibt eine lokale Änderung, die noch nicht gesendet (oder bestätigt) ist. */
  pending: boolean
  /** Das letzte Senden ist fehlgeschlagen: kein automatisches Wiederholen, bis `retry` oder eine neue Änderung kommt. */
  failed: boolean
}

/**
 * Fortschritt für den Häkelmodus: Änderungen wirken sofort lokal und werden 300 ms nach der letzten
 * Änderung gespeichert (entprellt). Ändert ein anderes Gerät den Stand, wird er übernommen – aber nur,
 * solange hier nichts aussteht. Beim Verlassen/Ausblenden der Seite wird sofort gespeichert.
 */
export function useProgressSync(pattern: Pattern) {
  const uid = useAuth().user?.uid ?? null
  const patternId = pattern.id
  const [local, setLocal] = useState<Local>({
    progress: pattern.progress,
    pending: false,
    failed: false,
  })
  const [error, setError] = useState<string | null>(null)

  // Stand eines anderen Geräts übernehmen (Anpassung während des Renderns statt Effekt).
  const [seenRemote, setSeenRemote] = useState(pattern.progress)
  if (pattern.progress !== seenRemote) {
    setSeenRemote(pattern.progress)
    if (!local.pending) setLocal({ progress: pattern.progress, pending: false, failed: false })
  }

  const send = useCallback(
    async (progress: Progress) => {
      if (!uid) return
      try {
        await awaitIfOnline(updateProgress(uid, patternId, progress))
      } catch (e) {
        // Der lokale Stand bleibt maßgeblich (pending), sonst würde der zurückgerollte Snapshot ihn ersetzen.
        setError(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.')
        setLocal((l) => (l.progress === progress ? { ...l, failed: true } : l))
        return
      }
      setError(null)
      setLocal((l) => (l.progress === progress ? { ...l, pending: false, failed: false } : l))
    },
    [uid, patternId],
  )

  // Entprellt senden: jede Änderung startet die Wartezeit neu.
  const timerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (!local.pending || local.failed) return
    const timer = setTimeout(() => void send(local.progress), PROGRESS_DEBOUNCE_MS)
    timerRef.current = timer
    return () => clearTimeout(timer)
  }, [local, send])

  // Ausstehendes sofort senden, wenn die Seite verlassen oder ausgeblendet wird.
  const flushRef = useRef<() => void>(() => {})
  useEffect(() => {
    flushRef.current = () => {
      if (!local.pending || local.failed) return
      clearTimeout(timerRef.current) // sofort senden: der entprellte Timer würde denselben Stand doppelt senden
      void send(local.progress)
    }
  })
  useEffect(() => {
    const flush = () => flushRef.current()
    const onHide = () => document.visibilityState === 'hidden' && flush()
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  const setProgress = useCallback(
    (progress: Progress) => setLocal({ progress, pending: true, failed: false }),
    [],
  )
  /** Den aktuellen Stand erneut senden (nach einem Fehler). */
  const latest = useRef(local.progress)
  useEffect(() => {
    latest.current = local.progress
  })
  // `failed` bleibt bis zum Erfolg gesetzt, damit der entprellte Timer nicht parallel ein zweites Mal sendet.
  const retry = useCallback(() => void send(latest.current), [send])
  return { progress: local.progress, setProgress, saving: local.pending, error, retry }
}
