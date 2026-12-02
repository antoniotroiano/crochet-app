import { afterEach, describe, expect, it, vi } from 'vitest'
import { firebaseConfigError, missingFirebaseEnv } from './app'
import { authErrorMessage } from './auth'

afterEach(() => vi.unstubAllEnvs())

describe('Firebase-Konfiguration', () => {
  it('meldet fehlende Werte mit Namen', () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', '')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'x.firebaseapp.com')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'x')
    vi.stubEnv('VITE_FIREBASE_APP_ID', '  ')
    expect(missingFirebaseEnv()).toEqual(['VITE_FIREBASE_API_KEY', 'VITE_FIREBASE_APP_ID'])
    const msg = firebaseConfigError()
    expect(msg).toMatch(/unvollständig/)
    expect(msg).toMatch(/VITE_FIREBASE_API_KEY/)
    expect(msg).toMatch(/\.env\.local/)
  })
  it('liefert null, wenn alles gesetzt ist (Sender-ID ist optional)', () => {
    vi.stubEnv('VITE_FIREBASE_API_KEY', 'k')
    vi.stubEnv('VITE_FIREBASE_AUTH_DOMAIN', 'd')
    vi.stubEnv('VITE_FIREBASE_PROJECT_ID', 'p')
    vi.stubEnv('VITE_FIREBASE_APP_ID', 'a')
    vi.stubEnv('VITE_FIREBASE_MESSAGING_SENDER_ID', '')
    expect(firebaseConfigError()).toBeNull()
  })
})

describe('authErrorMessage', () => {
  it('übersetzt bekannte Codes', () => {
    expect(authErrorMessage({ code: 'auth/wrong-password' })).toBe(
      'E-Mail oder Passwort ist falsch.',
    )
    expect(authErrorMessage({ code: 'auth/invalid-credential' })).toBe(
      'E-Mail oder Passwort ist falsch.',
    )
    expect(authErrorMessage({ code: 'auth/email-already-in-use' })).toMatch(/bereits registriert/)
    expect(authErrorMessage({ code: 'auth/weak-password' })).toMatch(/schwach/)
    expect(authErrorMessage({ code: 'auth/network-request-failed' })).toMatch(/Verbindung/)
  })
  it('behandelt unbekannte Codes und Nicht-Fehler', () => {
    expect(authErrorMessage({ code: 'auth/komisch' })).toBe('Unbekannter Fehler (auth/komisch).')
    expect(authErrorMessage(new Error('x'))).toMatch(/Unbekannter Fehler/)
    expect(authErrorMessage(undefined)).toMatch(/Unbekannter Fehler/)
  })
})

describe('authErrorMessage: geschlossene Registrierung', () => {
  it('erklärt gesperrte Registrierung und Passwortrichtlinie', () => {
    expect(authErrorMessage({ code: 'auth/admin-restricted-operation' })).toBe(
      'Neue Konten können nur vom Betreiber angelegt werden.',
    )
    expect(authErrorMessage({ code: 'auth/password-does-not-meet-requirements' })).toBe(
      'Das Passwort muss mindestens 10 Zeichen haben.',
    )
    expect(authErrorMessage({ code: 'auth/weak-password' })).toMatch(/10 Zeichen/)
  })
})

describe('authErrorMessage: Google und neue Codes', () => {
  it('erklärt blockierte Popups und nicht unterstützte Umgebungen verständlich', () => {
    expect(authErrorMessage({ code: 'auth/popup-blocked' })).toMatch(/Pop-ups/)
    expect(authErrorMessage({ code: 'auth/popup-blocked' })).toMatch(/E-Mail und Passwort/)
    expect(authErrorMessage({ code: 'auth/operation-not-supported-in-this-environment' })).toMatch(
      /Google-Anmeldung/,
    )
    expect(authErrorMessage({ code: 'auth/web-storage-unsupported' })).toMatch(/Speicher/)
    expect(authErrorMessage({ code: 'auth/requires-recent-login' })).toMatch(/erneut an/)
  })
})
