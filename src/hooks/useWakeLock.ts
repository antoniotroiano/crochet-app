import { useEffect } from 'react'

interface WakeLockSentinelLike {
  release: () => Promise<void>
}

/** Hält den Bildschirm wach (Screen Wake Lock API). Nicht verfügbar oder abgelehnt → still ignoriert. */
export function useWakeLock(active = true) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinelLike | null = null
    let cancelled = false

    const request = async () => {
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) void lock.release().catch(() => {})
        else sentinel = lock
      } catch {
        // z. B. Energiesparmodus oder nicht erlaubt: egal
      }
    }
    // Der Browser gibt die Sperre frei, wenn die Seite verdeckt wird → beim Zurückkehren neu anfordern.
    const onVisible = () => document.visibilityState === 'visible' && void request()

    void request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release().catch(() => {})
    }
  }, [active])
}
