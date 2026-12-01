/** So lange bleibt eine gelöschte Anleitung im Papierkorb wiederherstellbar. */
export const TRASH_DAYS = 30
const DAY_MS = 24 * 60 * 60 * 1000

interface Trashable {
  deletedAt?: number
}

/** Verbleibende Tage im Papierkorb (aufgerundet, nie negativ); `undefined`, wenn nicht im Papierkorb. */
export function trashDaysLeft(item: Trashable, now: number = Date.now()): number | undefined {
  if (item.deletedAt === undefined) return undefined
  return Math.max(0, Math.ceil((item.deletedAt + TRASH_DAYS * DAY_MS - now) / DAY_MS))
}

/**
 * Teilt in aktive, gelöschte (noch wiederherstellbar, zuletzt gelöschte zuerst) und abgelaufene
 * Anleitungen (länger als `TRASH_DAYS` im Papierkorb: werden endgültig entfernt).
 */
export function splitTrash<T extends Trashable>(
  items: readonly T[],
  now: number = Date.now(),
): { active: T[]; trashed: T[]; expired: T[] } {
  const active: T[] = []
  const trashed: T[] = []
  const expired: T[] = []
  for (const item of items) {
    if (item.deletedAt === undefined) active.push(item)
    else if (trashDaysLeft(item, now) === 0) expired.push(item)
    else trashed.push(item)
  }
  trashed.sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0))
  return { active, trashed, expired }
}
