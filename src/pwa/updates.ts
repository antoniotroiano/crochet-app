let current: ServiceWorkerRegistration | undefined

/** Merkt sich die Registrierung des Service Workers (gesetzt in PwaUpdateNotice). */
export function setRegistration(registration: ServiceWorkerRegistration | undefined) {
  current = registration
}

export type UpdateCheck = 'unsupported' | 'offline' | 'loading' | 'current' | 'failed'

/**
 * Fragt beim Server nach einer neuen Version. `loading` heißt: Eine neue Version wird gerade
 * geladen; sobald sie bereit ist, meldet PwaUpdateNotice sie (oder lädt die App neu).
 */
export async function checkForUpdate(): Promise<UpdateCheck> {
  if (!current) return 'unsupported'
  if (!navigator.onLine) return 'offline'
  try {
    await current.update()
  } catch {
    return 'failed'
  }
  return current.installing || current.waiting ? 'loading' : 'current'
}

/** Prüft still im Hintergrund (Fehler und Offline sind hier egal). */
export function checkForUpdateQuietly() {
  void checkForUpdate()
}
