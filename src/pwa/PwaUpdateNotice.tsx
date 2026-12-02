import { useEffect } from 'react'
import { registerSW } from 'virtual:pwa-register'
import { useToast } from '@/components/ui/toast-context'
import { checkForUpdateQuietly, setRegistration } from './updates'

const CHECK_EVERY_MS = 30 * 60 * 1000
let registered = false

/** Beim Häkeln oder Tippen darf die App nicht von selbst neu starten. */
function busy(): boolean {
  return (
    window.location.hash.includes('/crochet') ||
    document.documentElement.hasAttribute('data-typing')
  )
}

/**
 * Registriert den Service Worker (aktualisiert sich selbst) und sucht nach Updates: beim Start,
 * alle 30 Minuten und vor allem immer, wenn die App wieder in den Vordergrund kommt (auf dem
 * Handy läuft sie sonst tagelang im Hintergrund weiter). Ist eine neue Version bereit, lädt die
 * App von selbst neu, außer beim Häkeln oder Tippen: dort erscheint „Neu laden“.
 */
export default function PwaUpdateNotice() {
  const toast = useToast()
  useEffect(() => {
    if (registered) return
    registered = true
    registerSW({
      immediate: true,
      onNeedReload: () => {
        if (!busy()) {
          window.location.reload()
          return
        }
        toast.show({
          message: 'Neue Version verfügbar.',
          duration: 0,
          action: { label: 'Neu laden', onClick: () => window.location.reload() },
        })
      },
      onOfflineReady: () => toast.info('Die App ist jetzt auch offline nutzbar.'),
      onRegisteredSW: (_url, registration) => {
        setRegistration(registration)
        if (!registration) return
        setInterval(checkForUpdateQuietly, CHECK_EVERY_MS)
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') checkForUpdateQuietly()
        })
        window.addEventListener('online', checkForUpdateQuietly)
      },
    })
  }, [toast])
  return null
}
