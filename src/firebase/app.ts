import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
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

/** Firestore mit Offline-Cache (mehrere Tabs); wird in P5 genutzt. */
export function getDb(): Firestore {
  db ??= initializeFirestore(getFirebaseApp(), {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  })
  return db
}
