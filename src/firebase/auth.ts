import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
} from 'firebase/auth'
import { getFirebaseApp } from './app'
import { ensureUserProfile } from './userProfile'

let auth: Auth | undefined

/** Auth-Instanz mit dauerhafter Anmeldung (`browserLocalPersistence`). */
export function getAuthInstance(): Auth {
  if (!auth) {
    auth = getAuth(getFirebaseApp())
    void setPersistence(auth, browserLocalPersistence).catch((e: unknown) =>
      console.warn('Persistenz konnte nicht gesetzt werden', e),
    )
  }
  return auth
}

const MESSAGES: Record<string, string> = {
  'auth/invalid-credential': 'E-Mail oder Passwort ist falsch.',
  'auth/wrong-password': 'E-Mail oder Passwort ist falsch.',
  'auth/user-not-found': 'E-Mail oder Passwort ist falsch.',
  'auth/invalid-login-credentials': 'E-Mail oder Passwort ist falsch.',
  'auth/email-already-in-use': 'Diese E-Mail-Adresse ist bereits registriert.',
  'auth/weak-password': 'Das Passwort ist zu schwach (mindestens 6 Zeichen).',
  'auth/invalid-email': 'Die E-Mail-Adresse ist ungültig.',
  'auth/missing-email': 'Bitte gib eine E-Mail-Adresse ein.',
  'auth/missing-password': 'Bitte gib ein Passwort ein.',
  'auth/user-disabled': 'Dieses Konto wurde deaktiviert.',
  'auth/too-many-requests': 'Zu viele Versuche. Bitte warte einen Moment und versuche es erneut.',
  'auth/network-request-failed': 'Keine Verbindung. Prüfe deine Internetverbindung.',
  'auth/popup-closed-by-user': 'Die Anmeldung wurde abgebrochen.',
  'auth/cancelled-popup-request': 'Die Anmeldung wurde abgebrochen.',
  'auth/popup-blocked': 'Das Anmeldefenster wurde vom Browser blockiert.',
  'auth/operation-not-allowed': 'Diese Anmeldeart ist im Firebase-Projekt nicht aktiviert.',
  'auth/unauthorized-domain':
    'Diese Domain ist in Firebase nicht autorisiert (Authentication → Einstellungen → Autorisierte Domains).',
  'auth/account-exists-with-different-credential':
    'Zu dieser E-Mail-Adresse gibt es bereits ein Konto mit einer anderen Anmeldeart.',
}

function errorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code: unknown }).code
    return typeof code === 'string' ? code : undefined
  }
  return undefined
}

/** Firebase-Fehler → deutscher Text. */
export function authErrorMessage(error: unknown): string {
  const code = errorCode(error)
  if (code && MESSAGES[code]) return MESSAGES[code]
  return code ? `Unbekannter Fehler (${code}).` : 'Unbekannter Fehler. Bitte versuche es erneut.'
}

const isMobileBrowser = () => /android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent)

/** Google-Anmeldung per Popup; bei blockiertem Popup bzw. auf Mobilgeräten bei Fehler per Redirect. */
export async function signInWithGoogle(): Promise<void> {
  const authInstance = getAuthInstance()
  const provider = new GoogleAuthProvider()
  try {
    await signInWithPopup(authInstance, provider)
  } catch (e) {
    const code = errorCode(e)
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') throw e
    if (code === 'auth/popup-blocked' || isMobileBrowser()) {
      await signInWithRedirect(authInstance, provider)
      return
    }
    throw e
  }
}

/** Fehler einer Redirect-Anmeldung abholen (beim Start der App aufrufen). */
export async function consumeRedirectResult(): Promise<void> {
  await getRedirectResult(getAuthInstance())
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<void> {
  const cred = await createUserWithEmailAndPassword(getAuthInstance(), email.trim(), password)
  const name = displayName?.trim()
  if (name) {
    await updateProfile(cred.user, { displayName: name })
    await ensureUserProfile(cred.user, { updateName: true })
  }
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  await signInWithEmailAndPassword(getAuthInstance(), email.trim(), password)
}

export async function sendPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(getAuthInstance(), email.trim())
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(getAuthInstance())
}
