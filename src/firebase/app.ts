import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  clearIndexedDbPersistence,
  terminate,
  waitForPendingWrites,
  type Firestore,
} from 'firebase/firestore'

/** Ohne diese Werte kann Firebase nicht starten. (`VITE_FIREBASE_MESSAGING_SENDER_ID` wird nicht benötigt.) */
const REQUIRED_ENV = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_APP_ID',
] as const

function env(key: string): string {
  const value = (import.meta.env as Record<string, string | undefined>)[key]
  return value?.trim() ?? ''
}

export function missingFirebaseEnv(): string[] {
  return REQUIRED_ENV.filter((key) => !env(key))
}

/** Verständliche Fehlermeldung, wenn Umgebungsvariablen fehlen; sonst `null`. */
export function firebaseConfigError(): string | null {
  const missing = missingFirebaseEnv()
  if (missing.length === 0) return null
  return (
    `Die Firebase-Konfiguration ist unvollständig. Es fehlen: ${missing.join(', ')}. ` +
    'Lege die Datei .env.local an (Vorlage: .env.example), trage die Werte aus der Firebase-Konsole ein ' +
    'und starte den Dev-Server neu.'
  )
}

let app: FirebaseApp | undefined
let db: Firestore | undefined

export function getFirebaseApp(): FirebaseApp {
  const error = firebaseConfigError()
  if (error) throw new Error(error)
  app ??= initializeApp({
    apiKey: env('VITE_FIREBASE_API_KEY'),
    authDomain: env('VITE_FIREBASE_AUTH_DOMAIN'),
    projectId: env('VITE_FIREBASE_PROJECT_ID'),
    appId: env('VITE_FIREBASE_APP_ID'),
    messagingSenderId: env('VITE_FIREBASE_MESSAGING_SENDER_ID') || undefined,
  })
  return app
}

/** Firestore mit Offline-Cache (mehrere Tabs). */
export function getDb(): Firestore {
  db ??= initializeFirestore(getFirebaseApp(), {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  return db
}

/**
 * Gibt es lokale Änderungen, die der Server noch nicht bestätigt hat? Ohne Verbindung (oder wenn die
 * Antwort länger als `timeoutMs` dauert) gilt: ja. Ohne gestartetes Firestore: nein.
 */
export async function hasPendingWrites(timeoutMs = 1500): Promise<boolean> {
  if (!db) return false
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      waitForPendingWrites(db).then(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(true), timeoutMs)
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Beendet Firestore und leert den lokalen Cache (IndexedDB), damit nach dem Abmelden keine Daten der
 * Person auf dem Gerät bleiben. Danach erzeugt `getDb()` bei Bedarf eine neue Instanz. Fehler (z. B. ein
 * zweiter Tab hält den Cache offen) werden geloggt und blockieren das Abmelden nicht.
 */
export async function clearLocalData(): Promise<void> {
  const current = db
  if (!current) return
  db = undefined
  try {
    await terminate(current)
    await clearIndexedDbPersistence(current)
  } catch (e) {
    console.warn('Lokale Daten konnten nicht gelöscht werden', e)
  }
}
