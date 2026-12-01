import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore'
import {
  MAX_IMAGES_PER_PATTERN,
  imageSizeProblem,
  type FullImage,
  type PatternImage,
} from '@/domain/image'
import { newId } from '@/lib/ids'
import type { CompressedImage } from '@/lib/imageCompress'
import { getDb } from './app'
import { toMillis, toUpdateData } from './patternConverter'
import { firestoreErrorMessage } from './patternsRepo'

const imagesCol = (uid: string, patternId: string) =>
  collection(getDb(), 'users', uid, 'patterns', patternId, 'images')
const imageDoc = (uid: string, patternId: string, imageId: string) =>
  doc(getDb(), 'users', uid, 'patterns', patternId, 'images', imageId)
const imageDataCol = (uid: string, patternId: string) =>
  collection(getDb(), 'users', uid, 'patterns', patternId, 'imageData')
const imageDataDoc = (uid: string, patternId: string, imageId: string) =>
  doc(getDb(), 'users', uid, 'patterns', patternId, 'imageData', imageId)
const patternDoc = (uid: string, patternId: string) =>
  doc(getDb(), 'users', uid, 'patterns', patternId)

/**
 * Speichert ein Foto in zwei Dokumenten: Metadaten mit Vorschaubild (`images`) und Hauptbild (`imageData`).
 * Wirft synchron, wenn es zu groß ist oder schon 10 Fotos existieren.
 * Hat die Anleitung noch kein Titelbild, wird dieses Foto automatisch eins (atomar im selben Schritt).
 * `committed` erst nach Server-Bestätigung (offline später) – siehe `awaitIfOnline`.
 */
export function addImage(
  uid: string,
  patternId: string,
  image: CompressedImage,
  context: { imageCount: number; hasCover: boolean },
): { id: string; committed: Promise<void> } {
  if (context.imageCount >= MAX_IMAGES_PER_PATTERN) {
    throw new Error(`Mehr als ${MAX_IMAGES_PER_PATTERN} Fotos pro Anleitung sind nicht möglich.`)
  }
  const problem = imageSizeProblem(image.data, image.thumb)
  if (problem) throw new Error(problem)
  const id = newId()
  const batch = writeBatch(getDb())
  batch.set(imageDoc(uid, patternId, id), {
    thumb: image.thumb,
    width: image.width,
    height: image.height,
    createdAt: serverTimestamp(),
  })
  batch.set(imageDataDoc(uid, patternId, id), { data: image.data })
  if (!context.hasCover) {
    batch.update(
      patternDoc(uid, patternId),
      toUpdateData({ coverImageId: id, coverThumb: image.thumb }),
    )
  }
  return { id, committed: batch.commit() }
}

/** Löscht ein Foto; war es das Titelbild, wird das Titelbild der Anleitung mit entfernt. */
export function deleteImage(
  uid: string,
  patternId: string,
  imageId: string,
  wasCover: boolean,
): Promise<void> {
  const batch = writeBatch(getDb())
  batch.delete(imageDoc(uid, patternId, imageId))
  batch.delete(imageDataDoc(uid, patternId, imageId))
  if (wasCover) {
    batch.update(
      patternDoc(uid, patternId),
      toUpdateData({ coverImageId: undefined, coverThumb: undefined }),
    )
  }
  return batch.commit()
}

/** Setzt das Titelbild (speichert `coverImageId` und das kleine `coverThumb` für die Liste). */
export function setCoverImage(
  uid: string,
  patternId: string,
  image: Pick<PatternImage, 'id' | 'thumb'>,
): Promise<void> {
  const batch = writeBatch(getDb())
  batch.update(
    patternDoc(uid, patternId),
    toUpdateData({ coverImageId: image.id, coverThumb: image.thumb }),
  )
  return batch.commit()
}

/** Firestore-Dokumente → Fotos; ungültige Dokumente werden geloggt und übersprungen. */
function toImages(
  docs: {
    id: string
    data: (options?: { serverTimestamps: 'estimate' }) => Record<string, unknown>
  }[],
): PatternImage[] {
  const images: PatternImage[] = []
  for (const d of docs) {
    const x = d.data({ serverTimestamps: 'estimate' })
    if (typeof x.thumb !== 'string') {
      console.error(`Ungültiges Foto ${d.id} übersprungen`)
      continue
    }
    images.push({
      id: d.id,
      thumb: x.thumb,
      width: typeof x.width === 'number' ? x.width : 0,
      height: typeof x.height === 'number' ? x.height : 0,
      caption: typeof x.caption === 'string' ? x.caption : undefined,
      createdAt: toMillis(x.createdAt),
      // Fotos aus der Zeit vor der Aufteilung tragen ihr Hauptbild noch im selben Dokument.
      data: typeof x.data === 'string' ? x.data : undefined,
    })
  }
  return images
}

/** Alle Fotos einer Anleitung mit Hauptbild laden (für das Backup), älteste zuerst. */
export async function fetchImages(uid: string, patternId: string): Promise<FullImage[]> {
  const [meta, data] = await Promise.all([
    getDocs(query(imagesCol(uid, patternId), orderBy('createdAt', 'asc'))),
    getDocs(imageDataCol(uid, patternId)),
  ])
  const mainById = new Map<string, string>()
  for (const d of data.docs) {
    const x = d.data()
    if (typeof x.data === 'string') mainById.set(d.id, x.data)
  }
  const full: FullImage[] = []
  for (const image of toImages(meta.docs)) {
    const main = image.data ?? mainById.get(image.id)
    if (main === undefined) {
      console.error(`Foto ${image.id} hat kein Hauptbild und wird übersprungen`)
      continue
    }
    full.push({ ...image, data: main })
  }
  return full
}

/** Hauptbild eines Fotos nachladen; `null`, wenn es keins gibt. */
export async function fetchImageData(
  uid: string,
  patternId: string,
  imageId: string,
): Promise<string | null> {
  const snapshot = await getDoc(imageDataDoc(uid, patternId, imageId))
  const data = snapshot.exists() ? snapshot.data().data : undefined
  return typeof data === 'string' ? data : null
}

/**
 * Zieht Fotos im alten Format (Hauptbild im selben Dokument wie das Vorschaubild) um: Hauptbild nach
 * `imageData/{id}`, Feld `data` aus `images/{id}` entfernen. Ein Schreibvorgang je Foto (jeweils atomar).
 */
export function migrateLegacyImages(
  uid: string,
  patternId: string,
  legacy: readonly FullImage[],
): Promise<void> {
  return Promise.all(
    legacy.map((image) => {
      const batch = writeBatch(getDb())
      batch.set(imageDataDoc(uid, patternId, image.id), { data: image.data })
      batch.update(imageDoc(uid, patternId, image.id), { data: deleteField() })
      return batch.commit()
    }),
  ).then(() => undefined)
}

/** Echtzeit-Liste der Fotos einer Anleitung (ohne Hauptbilder), älteste zuerst. */
export function subscribeImages(
  uid: string,
  patternId: string,
  onNext: (images: PatternImage[]) => void,
  onError: (message: string) => void,
): Unsubscribe {
  const q = query(imagesCol(uid, patternId), orderBy('createdAt', 'asc'))
  return onSnapshot(
    q,
    (snapshot) => onNext(toImages(snapshot.docs)),
    (error) => onError(firestoreErrorMessage(error)),
  )
}
