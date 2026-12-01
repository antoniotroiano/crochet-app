/**
 * Fotos liegen als Base64-Text in Firestore (kein Storage im Spark-Plan), siehe PLAN.md Abschnitt 2.
 * Je Foto zwei Dokumente: `images/{id}` mit Metadaten und Vorschaubild (wird mit der Galerie geladen) und
 * `imageData/{id}` mit dem Hauptbild (wird erst beim Vergrößern bzw. für das große Titelbild geladen).
 */

export const MAX_IMAGES_PER_PATTERN = 10
/** Längste Seite des Hauptbildes / des Vorschaubildes in Pixeln. */
export const IMAGE_MAX_SIDE = 1280
export const THUMB_MAX_SIDE = 320
/** Zielgröße des Hauptbildes (Binärdaten) und Obergrenze des Vorschaubildes. */
export const IMAGE_TARGET_BYTES = 300 * 1024
export const THUMB_MAX_BYTES = 20 * 1024
/** Harte Grenzen in Zeichen (Länge der Base64-Strings); müssen zu `firestore.rules` passen. */
/** Hauptbild: eigenes Dokument (Firestore-Grenze 1 MiB). */
export const MAX_IMAGE_DOC_CHARS = 900_000
export const MAX_THUMB_CHARS = 30_000

export interface PatternImage {
  id: string
  /** Vorschaubild als Data-URL, z. B. `data:image/webp;base64,…` */
  thumb: string
  width: number
  height: number
  caption?: string
  createdAt: number
  /**
   * Hauptbild als Data-URL. Fehlt bei Fotos im neuen Format (dann per `fetchImageData` nachladen) und steht
   * nur bei alten Dokumenten direkt dabei, bis sie beim Öffnen der Galerie umgezogen wurden.
   */
  data?: string
}

/** Foto mit Hauptbild (Backup, Wiederherstellen). */
export type FullImage = PatternImage & { data: string }

/** Fehlertext, wenn die Bilddaten nicht gespeichert werden dürfen; sonst `null`. */
export function imageSizeProblem(data: string, thumb: string): string | null {
  if (thumb.length >= MAX_THUMB_CHARS) return 'Das Vorschaubild ist zu groß.'
  if (data.length >= MAX_IMAGE_DOC_CHARS) {
    return 'Das Foto ist zu groß (Grenze: 900 KB). Bitte ein kleineres Bild wählen.'
  }
  return null
}

/** Skaliert so, dass die längere Seite höchstens `maxSide` hat (nie vergrößern, mindestens 1 px). */
export function scaleToFit(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const factor = Math.min(1, maxSide / Math.max(width, height))
  return {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
}
