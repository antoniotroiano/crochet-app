import {
  IMAGE_MAX_SIDE,
  IMAGE_TARGET_BYTES,
  THUMB_MAX_BYTES,
  THUMB_MAX_SIDE,
  imageSizeProblem,
  scaleToFit,
} from '@/domain/image'

export interface CompressedImage {
  /** Data-URL des Hauptbildes (WebP, sonst JPEG). */
  data: string
  /** Data-URL des Vorschaubildes (320 px). */
  thumb: string
  width: number
  height: number
}

export interface Encoded {
  blob: Blob
  width: number
  height: number
}

const QUALITIES = [0.8, 0.7, 0.6, 0.5, 0.4]
const SCALES = [1, 0.8, 0.64, 0.5]

/**
 * Probiert Qualitätsstufen von 0,8 abwärts, danach kleinere Maße, bis das Ergebnis höchstens
 * `maxBytes` groß ist. `encode` erzeugt das Bild für (Qualität, Maßstab).
 */
export async function encodeWithin(
  maxBytes: number,
  encode: (quality: number, scale: number) => Promise<Encoded>,
): Promise<Encoded> {
  for (const scale of SCALES) {
    for (const quality of QUALITIES) {
      const result = await encode(quality, scale)
      if (result.blob.size <= maxBytes) return result
    }
  }
  throw new Error('Das Foto lässt sich nicht klein genug komprimieren.')
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Das Foto konnte nicht gelesen werden.'))
    reader.readAsDataURL(blob)
  })
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Das Foto konnte nicht umgewandelt werden.'))),
      mime,
      quality,
    ),
  )
}

/** Safari kann WebP oft nicht erzeugen und liefert dann PNG – dann stattdessen JPEG. */
function pickMime(canvas: HTMLCanvasElement): 'image/webp' | 'image/jpeg' {
  return canvas.toDataURL('image/webp').startsWith('data:image/webp') ? 'image/webp' : 'image/jpeg'
}

function renderer(bitmap: ImageBitmap, maxSide: number, mime?: string) {
  return async (quality: number, scale: number): Promise<Encoded> => {
    const { width, height } = scaleToFit(bitmap.width, bitmap.height, Math.round(maxSide * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Dein Browser kann das Foto nicht verarbeiten.')
    ctx.drawImage(bitmap, 0, 0, width, height)
    const blob = await canvasToBlob(canvas, mime ?? pickMime(canvas), quality)
    return { blob, width, height }
  }
}

/**
 * Verkleinert ein Foto auf höchstens 1280 px (WebP/JPEG, Qualität 0,8, bei > 300 KB schrittweise
 * niedriger) und erzeugt ein 320-px-Vorschaubild. Ergebnis als Data-URLs.
 */
export async function compressImage(file: File): Promise<CompressedImage> {
  if (!file.type.startsWith('image/')) throw new Error('Das ist keine Bilddatei.')
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Das Bild konnte nicht geöffnet werden (Format nicht unterstützt?).')
  }
  try {
    const main = await encodeWithin(IMAGE_TARGET_BYTES, renderer(bitmap, IMAGE_MAX_SIDE))
    const thumb = await encodeWithin(THUMB_MAX_BYTES, renderer(bitmap, THUMB_MAX_SIDE))
    const [data, thumbUrl] = await Promise.all([
      blobToDataUrl(main.blob),
      blobToDataUrl(thumb.blob),
    ])
    const problem = imageSizeProblem(data, thumbUrl)
    if (problem) throw new Error(problem)
    return { data, thumb: thumbUrl, width: main.width, height: main.height }
  } finally {
    bitmap.close()
  }
}
