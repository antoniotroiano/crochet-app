import {
  collection,
  deleteField,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import {
  patternDraftSchema,
  type Pattern,
  type PatternDraft,
  type Progress,
} from '@/domain/pattern'
import { getDb } from './app'
import { fromFirestore, stripUndefined, toCreateData, toUpdateData } from './patternConverter'

const patternsCol = (uid: string) => collection(getDb(), 'users', uid, 'patterns')
const patternDoc = (uid: string, id: string) => doc(getDb(), 'users', uid, 'patterns', id)
const imagesCol = (uid: string, id: string) =>
  collection(getDb(), 'users', uid, 'patterns', id, 'images')
const imageDataCol = (uid: string, id: string) =>
  collection(getDb(), 'users', uid, 'patterns', id, 'imageData')

/** Fehlertext (Deutsch) für Firestore-Fehler. */
export function firestoreErrorMessage(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : ''
  if (code === 'permission-denied') {
    return 'Keine Berechtigung. Sind die Firestore-Regeln deployt und bist du angemeldet?'
  }
  if (code === 'unavailable') return 'Keine Verbindung zum Server.'
  if (code === 'resource-exhausted') {
    return 'Das Tageskontingent der Datenbank ist aufgebraucht. Bitte morgen erneut versuchen.'
  }
  if (code === 'not-found') return 'Diese Anleitung gibt es nicht mehr.'
  if (code === 'invalid-argument') return 'Die Daten sind zu groß oder ungültig.'
  return code
    ? `Fehler beim Zugriff auf die Daten (${code}).`
    : 'Fehler beim Zugriff auf die Daten.'
}

/**
 * Legt eine Anleitung an. Die ID steht sofort fest; `committed` wird erst erfüllt, wenn der
 * Server bestätigt hat (offline: später). Die UI darf daher nicht blind darauf warten – siehe `awaitIfOnline`.
 * Wirft synchron, wenn der Entwurf ungültig ist (z. B. leerer Titel).
 */
export function createPattern(
  uid: string,
  draft: PatternDraft,
): { id: string; committed: Promise<void> } {
  const valid = patternDraftSchema.parse(draft)
  const ref = doc(patternsCol(uid))
  return { id: ref.id, committed: setDoc(ref, toCreateData(uid, valid)) }
}

/** Ändert Felder; `undefined` entfernt das Feld. `updatedAt` setzt der Server. */
export function updatePattern(
  uid: string,
  id: string,
  partial: Partial<PatternDraft>,
): Promise<void> {
  return updateDoc(patternDoc(uid, id), toUpdateData(partial))
}

/** Speichert den Fortschritt (setzt wie jede Änderung `updatedAt`). */
export function updateProgress(uid: string, id: string, progress: Progress): Promise<void> {
  return updateDoc(patternDoc(uid, id), {
    progress: stripUndefined(progress),
    updatedAt: serverTimestamp(),
  })
}

/** Verschiebt die Anleitung in den Papierkorb (`deletedAt`); Bilder bleiben erhalten. */
export function trashPattern(uid: string, id: string): Promise<void> {
  return updateDoc(patternDoc(uid, id), {
    deletedAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
}

/** Holt eine Anleitung aus dem Papierkorb zurück. */
export function restorePattern(uid: string, id: string): Promise<void> {
  return updateDoc(patternDoc(uid, id), {
    deletedAt: deleteField(),
    updatedAt: serverTimestamp(),
  })
}

/**
 * Löscht die Anleitung endgültig samt Bildern. Aufgelistet wird nur `images`; die `imageData`-Referenzen
 * werden aus denselben IDs gebildet (Löschen nicht vorhandener Dokumente ist erlaubt), damit keine
 * Hauptbilder heruntergeladen werden. Scheitert das Auflisten, wird geworfen und nichts gelöscht.
 */
export async function deletePattern(uid: string, id: string): Promise<void> {
  const images = await getDocs(imagesCol(uid, id))
  // Ein Batch (Bilder + Anleitung): offline wird er sofort lokal angewendet und eingereiht.
  const batch = writeBatch(getDb())
  for (const image of images.docs) {
    batch.delete(image.ref)
    batch.delete(doc(imageDataCol(uid, id), image.id))
  }
  batch.delete(patternDoc(uid, id))
  await batch.commit()
}

/** Echtzeit-Liste, neueste Änderung zuerst. Ungültige Dokumente werden geloggt und übersprungen. */
export function subscribePatterns(
  uid: string,
  onNext: (patterns: Pattern[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  const q = query(patternsCol(uid), orderBy('updatedAt', 'desc'))
  return onSnapshot(
    q,
    (snapshot) => {
      const patterns: Pattern[] = []
      for (const d of snapshot.docs) {
        const result = fromFirestore(d.id, d.data({ serverTimestamps: 'estimate' }))
        if (result.ok) patterns.push(result.value)
        else console.error(`Ungültige Anleitung ${d.id} übersprungen: ${result.error}`)
      }
      onNext(patterns)
    },
    (error) => onError(firestoreErrorMessage(error)),
  )
}

/** Echtzeit-Einzelansicht; `null`, wenn es die Anleitung nicht (mehr) gibt. */
export function subscribePattern(
  uid: string,
  id: string,
  onNext: (pattern: Pattern | null) => void,
  onError: (message: string) => void,
): Unsubscribe {
  return onSnapshot(
    patternDoc(uid, id),
    (snapshot) => {
      if (!snapshot.exists()) return onNext(null)
      const result = fromFirestore(snapshot.id, snapshot.data({ serverTimestamps: 'estimate' }))
      if (result.ok) return onNext(result.value)
      console.error(`Ungültige Anleitung ${id}: ${result.error}`)
      onError('Diese Anleitung ist beschädigt und kann nicht angezeigt werden.')
    },
    (error) => onError(firestoreErrorMessage(error)),
  )
}
