import { deleteField, serverTimestamp, type DocumentData } from 'firebase/firestore'
import { patternSchema, type Pattern, type PatternDraft } from '@/domain/pattern'
import { fail, ok, type Result } from '@/io/result'

/** Entfernt `undefined` rekursiv (Firestore lehnt es ab). Nur für reine Objekte/Arrays. */
export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) return value.map(stripUndefined) as T
  if (
    value !== null &&
    typeof value === 'object' &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, stripUndefined(v)]),
    ) as T
  }
  return value
}

/** Firestore-Timestamp, Date oder Zahl → Millisekunden. */
export function toMillis(value: unknown): number {
  if (typeof value === 'number') return value
  if (value instanceof Date) return value.getTime()
  if (
    typeof value === 'object' &&
    value !== null &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis()
  }
  return 0
}

/** Daten für ein neues Dokument (ohne id; Zeitstempel vom Server). */
export function toCreateData(uid: string, draft: PatternDraft): DocumentData {
  return {
    ...stripUndefined(draft),
    ownerId: uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  }
}

/** Daten für `updateDoc`: `undefined` löscht das Feld, `updatedAt` kommt vom Server. */
export function toUpdateData(partial: Partial<PatternDraft>): DocumentData {
  const data: DocumentData = {}
  for (const [key, value] of Object.entries(partial)) {
    data[key] = value === undefined ? deleteField() : stripUndefined(value)
  }
  data.updatedAt = serverTimestamp()
  return data
}

/**
 * Dokument → Pattern. Prüft mit zod; ungültige Dokumente liefern einen Fehlertext,
 * damit der Aufrufer sie loggen und überspringen kann.
 */
export function fromFirestore(id: string, data: DocumentData): Result<Pattern, string> {
  const parsed = patternSchema.safeParse({
    ...data,
    id,
    createdAt: toMillis(data.createdAt),
    updatedAt: toMillis(data.updatedAt),
    deletedAt: data.deletedAt == null ? undefined : toMillis(data.deletedAt),
  })
  if (parsed.success) return ok(parsed.data)
  return fail(
    parsed.error.issues.map((i) => `${i.path.join('.') || '(Dokument)'}: ${i.message}`).join('; '),
  )
}

export const patternConverter = { toCreateData, toUpdateData, fromFirestore }
