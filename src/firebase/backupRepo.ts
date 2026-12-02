import { collection, doc, Timestamp, writeBatch, type WriteBatch } from 'firebase/firestore'
import type { BackupPattern } from '@/io/backup'
import { getDb } from './app'
import { awaitIfOnline } from '@/lib/online'
import { stripUndefined } from './patternConverter'

/** Dubletten (gleiche Original-ID) überspringen oder als Kopie mit neuer ID anlegen. */
export type DuplicateMode = 'skip' | 'copy'

export interface RestoreSummary {
  restored: number
  skipped: number
  images: number
}

/** Fehler beim Wiederherstellen: sagt, was fertig ist, was nur teilweise und was gar nicht. */
export class RestoreError extends Error {
  readonly completed: string[]
  readonly withoutAllPhotos: string[]
  readonly notRestored: string[]

  constructor(
    completed: string[],
    withoutAllPhotos: string[],
    notRestored: string[],
    cause: unknown,
  ) {
    const part = (label: string, titles: string[]) =>
      titles.length > 0 ? ` ${label}: ${titles.join(', ')}.` : ''
    super(
      'Das Wiederherstellen ist unterwegs abgebrochen.' +
        part('Vollständig', completed) +
        part('Ohne alle Fotos', withoutAllPhotos) +
        part('Nicht wiederhergestellt', notRestored) +
        ' Du kannst es noch einmal versuchen; vorhandene Anleitungen lassen sich überspringen.',
      { cause },
    )
    this.name = 'RestoreError'
    this.completed = completed
    this.withoutAllPhotos = withoutAllPhotos
    this.notRestored = notRestored
  }
}

/** Eine Anleitung als Folge von Schreibvorgängen: zuerst die Anleitung, dann die Foto-Batches. */
interface RestoreGroup {
  title: string
  batches: WriteBatch[]
}

/** Pro Schreibvorgang höchstens so viele Zeichen Bilddaten (Firestore: 10 MiB je Commit). */
const BATCH_CHAR_BUDGET = 4_000_000

/** Puffer für eine vorgehende Geräteuhr: die Regeln lehnen Zeitpunkte nach der Serverzeit ab. */
const CLOCK_SKEW_MS = 10 * 60_000

/** Zeitpunkte aus dem Backup dürfen nicht in der Zukunft liegen (die Regeln lehnen das ab). */
const clampPast = (ms: number) => Timestamp.fromMillis(Math.min(ms, Date.now() - CLOCK_SKEW_MS))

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
  const groups: RestoreGroup[] = []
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
    const group: RestoreGroup = { title: item.title, batches: [batch] }
    groups.push(group)
    batch.set(ref, data)
    let chars = 0
    for (const img of images) {
      const size = img.data.length + img.thumb.length
      if (chars > 0 && chars + size > BATCH_CHAR_BUDGET) {
        batch = writeBatch(db)
        group.batches.push(batch)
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

  return { ...summary, committed: commitInOrder(groups) }
}

/**
 * Schickt die Batches nacheinander ab (je Anleitung erst die Anleitung, dann die Fotos), damit nie Fotos
 * ohne Anleitung entstehen. Offline wird nicht auf den Server gewartet (`awaitIfOnline`); die Reihenfolge
 * bleibt trotzdem erhalten. Bei einem Fehler wird abgebrochen und ein `RestoreError` geworfen.
 */
async function commitInOrder(groups: readonly RestoreGroup[]): Promise<void> {
  for (const [g, group] of groups.entries()) {
    for (const [b, batch] of group.batches.entries()) {
      try {
        await awaitIfOnline(batch.commit())
      } catch (e) {
        const titles = (list: readonly RestoreGroup[]) => list.map((x) => x.title)
        throw new RestoreError(
          titles(groups.slice(0, g)),
          b > 0 ? [group.title] : [],
          titles(groups.slice(b > 0 ? g + 1 : g)),
          e,
        )
      }
    }
  }
}
