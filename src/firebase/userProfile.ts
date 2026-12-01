import type { User } from 'firebase/auth'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { getDb } from './app'

/**
 * Legt `users/{uid}` an (displayName, createdAt), falls es noch fehlt.
 * Mit `updateName` wird nur der Anzeigename aktualisiert. Fehler (z. B. offline oder
 * Regeln noch nicht deployt) werden geloggt und blockieren die Anmeldung nicht.
 */
export async function ensureUserProfile(
  user: Pick<User, 'uid' | 'displayName' | 'email'>,
  options: { updateName?: boolean } = {},
): Promise<void> {
  try {
    const ref = doc(getDb(), 'users', user.uid)
    const displayName = user.displayName ?? user.email ?? ''
    if (options.updateName) {
      await setDoc(ref, { displayName }, { merge: true })
      return
    }
    const snapshot = await getDoc(ref)
    if (!snapshot.exists()) {
      await setDoc(ref, { displayName, createdAt: serverTimestamp() }, { merge: true })
    }
  } catch (e) {
    console.warn('Nutzerprofil konnte nicht angelegt werden', e)
  }
}
