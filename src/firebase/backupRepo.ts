import { collection, doc, Timestamp, writeBatch, type WriteBatch } from 'firebase/firestore'
import type { BackupPattern } from '@/io/backup'
import { getDb } from './app'
import { stripUndefined } from './patternConverter'

/** Dubletten (gleiche Original-ID) überspringen oder als Kopie mit neuer ID anlegen. */
export type DuplicateMode = 'skip' | 'copy'

export interface RestoreSummary {
  restored: number
  skipped: number
  images: number
}

/** Pro Schreibvorgang höchstens so viele Zeichen Bilddaten (Firestore: 10 MiB je Commit). */
const BATCH_CHAR_BUDGET = 4_000_000

/** Zeitpunkte aus dem Backup dürfen nicht in der Zukunft liegen (die Regeln lehnen das ab). */
const clampPast = (ms: number) => Timestamp.fromMillis(Math.min(ms, Date.now() - 60_000))

/**
 * Legt Anleitungen samt Fotos aus einem Backup an. Nicht doppelte behalten ihre ID (ein zweites
 * Wiederherstellen erkennt sie dann als Dubletten), Kopien bekommen eine neue ID und „(Kopie)“ im Titel.
 * `committed` wird erst nach Server-Bestätigung erfüllt (offline später) – siehe `awaitIfOnline`.
 */
export function restoreBackup(
  uid: string,
  items: readonly BackupPattern[],
  existingIds: ReadonlySet<string>,
  mode: DuplicateMode,
): RestoreSummary & { committed: Promise<void> } {
  const db = getDb()
  const patterns = collection(db, 'users', uid, 'patterns')
  const batches: WriteBatch[] = []
  const summary: RestoreSummary = { restored: 0, skipped: 0, images: 0 }

  for (const item of items) {
    const duplicate = existingIds.has(item.id)
    if (duplicate && mode === 'skip') {
      summary.skipped += 1
      continue
    }
    const ref = duplicate ? doc(patterns) : doc(patterns, item.id)
    const { id: _id, images, ...fields } = item
    void _id
    const data = stripUndefined({
      ...fields,
      title: duplicate ? `${item.title} (Kopie)` : item.title,
      ownerId: uid,
      createdAt: clampPast(item.createdAt),
      updatedAt: clampPast(item.updatedAt),
    })

    let batch = writeBatch(db)
    batches.push(batch)
    batch.set(ref, data)
    let chars = 0
    for (const img of images) {
      const size = img.data.length + img.thumb.length
      if (chars > 0 && chars + size > BATCH_CHAR_BUDGET) {
        batch = writeBatch(db)
        batches.push(batch)
        chars = 0
      }
      chars += size
      batch.set(doc(db, 'users', uid, 'patterns', ref.id, 'imageData', img.id), { data: img.data })
      batch.set(
        doc(db, 'users', uid, 'patterns', ref.id, 'images', img.id),
        stripUndefined({
          thumb: img.thumb,
          width: img.width,
          height: img.height,
          caption: img.caption,
          createdAt: clampPast(img.createdAt),
        }),
      )
    }
    summary.restored += 1
    summary.images += images.length
  }

  return {
    ...summary,
    committed: Promise.all(batches.map((b) => b.commit())).then(() => undefined),
  }
}
