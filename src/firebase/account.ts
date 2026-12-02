import {
  EmailAuthProvider,
  GoogleAuthProvider,
  deleteUser,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth'
import { collection, doc, getDocs, writeBatch } from 'firebase/firestore'
import { clearLocalData, getDb } from './app'
import { getAuthInstance } from './auth'
import { ensureUserProfile } from './userProfile'

function currentUser(): User {
  const user = getAuthInstance().currentUser
  if (!user) throw new Error('Nicht angemeldet.')
  return user
}

/** Kann sich die Person mit E-Mail und Passwort anmelden (dann sind Passwort ändern und Re-Auth per Passwort möglich)? */
export function hasPasswordProvider(user: Pick<User, 'providerData'> | null): boolean {
  return Boolean(user?.providerData?.some((p) => p.providerId === EmailAuthProvider.PROVIDER_ID))
}

/** Anzeigenamen in Firebase Auth und im Profildokument ändern. */
export async function updateDisplayName(name: string): Promise<void> {
  const user = currentUser()
  await updateProfile(user, { displayName: name.trim() })
  await ensureUserProfile(user, { updateName: true })
}

/** Bestätigt die Identität erneut (Passwort bei E-Mail-Konten, sonst Google-Popup). */
async function reauthenticate(user: User, password?: string): Promise<void> {
  if (hasPasswordProvider(user)) {
    if (!user.email || !password) {
      throw Object.assign(new Error('Bitte gib dein Passwort ein.'), {
        code: 'auth/missing-password',
      })
    }
    await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, password))
  } else {
    await reauthenticateWithPopup(user, new GoogleAuthProvider())
  }
}

/** Passwort ändern (nur E-Mail-Konten); verlangt das aktuelle Passwort. */
export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  const user = currentUser()
  if (!hasPasswordProvider(user)) {
    throw new Error('Dieses Konto meldet sich mit Google an und hat kein Passwort.')
  }
  await reauthenticate(user, currentPassword)
  await updatePassword(user, newPassword)
}

/**
 * Alle Firestore-Daten einer Person löschen: Anleitungen (auch im Papierkorb) mit Fotos, dann das Profil.
 * Fotos werden über die vorhandenen Anleitungen gefunden. Fotos ohne Anleitung (Altlasten) bleiben liegen;
 * seit den Regeln aus P2 (Foto nur mit Anleitung) entstehen keine neuen, und `deletePattern` bricht ab,
 * statt nur die Anleitung zu löschen. Eine `collectionGroup`-Suche wäre unverhältnismäßig.
 */
export async function deleteAllUserData(uid: string): Promise<void> {
  const db = getDb()
  const patterns = await getDocs(collection(db, 'users', uid, 'patterns'))
  let batch = writeBatch(db)
  let ops = 0
  const flush = async () => {
    if (ops === 0) return
    await batch.commit()
    batch = writeBatch(db)
    ops = 0
  }
  for (const p of patterns.docs) {
    // Nur `images` auflisten; die Hauptbilder (`imageData`) haben dieselben IDs und werden nicht geladen.
    const images = await getDocs(collection(p.ref, 'images'))
    for (const img of images.docs) {
      batch.delete(img.ref)
      batch.delete(doc(p.ref, 'imageData', img.id))
      ops += 2
      if (ops >= 400) await flush()
    }
    batch.delete(p.ref)
    if (++ops >= 400) await flush()
  }
  batch.delete(doc(db, 'users', uid))
  ops += 1
  await flush()
}

/**
 * Konto endgültig löschen: erst Identität bestätigen, dann alle Daten, zuletzt das Auth-Konto
 * (Firestore-Regeln brauchen die Anmeldung, daher diese Reihenfolge). Braucht Netz.
 */
export async function deleteAccount(password?: string): Promise<void> {
  if (!navigator.onLine) {
    throw new Error('Zum Löschen des Kontos brauchst du eine Internetverbindung.')
  }
  const user = currentUser()
  await reauthenticate(user, password)
  await deleteAllUserData(user.uid)
  await deleteUser(user)
  await clearLocalData()
}
