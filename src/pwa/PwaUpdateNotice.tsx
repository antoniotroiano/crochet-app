import { useEffect } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { useToast } from '@/components/ui/toast-context'

const CHECK_EVERY_MS = 60 * 60 * 1000
let registered = false

/**
 * Registriert den Service Worker (aktualisiert sich selbst). Ist eine neue Version installiert,
 * erscheint der Hinweis „Neue Version verfügbar“ – neu geladen wird erst auf Tipp, damit beim
 * Häkeln nichts mitten in der Reihe neu startet.
 */
export default function PwaUpdateNotice() {
  const toast = useToast()
  useEffect(() => {
    if (registered) return
    registered = true
    registerSW({
      immediate: true,
      onNeedReload: () =>
        toast.show({
          message: 'Neue Version verfügbar.',
          duration: 0,
          action: { label: 'Neu laden', onClick: () => window.location.reload() },
        }),
      onOfflineReady: () => toast.info('Die App ist jetzt auch offline nutzbar.'),
      onRegisteredSW: (_url, registration) => {
        if (registration) setInterval(() => void registration.update(), CHECK_EVERY_MS)
      },
    })
  }, [toast])
  return null
}
