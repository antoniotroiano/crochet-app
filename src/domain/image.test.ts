import { describe, expect, it } from 'vitest'
import {
  MAX_IMAGES_PER_PATTERN,
  MAX_IMAGE_DOC_CHARS,
  MAX_THUMB_CHARS,
  imageSizeProblem,
  scaleToFit,
} from './image'

describe('scaleToFit', () => {
  it('verkleinert die längere Seite und behält das Seitenverhältnis', () => {
    expect(scaleToFit(4000, 3000, 1280)).toEqual({ width: 1280, height: 960 })
    expect(scaleToFit(3000, 4000, 1280)).toEqual({ width: 960, height: 1280 })
  })
  it('vergrößert nie', () => {
    expect(scaleToFit(800, 600, 1280)).toEqual({ width: 800, height: 600 })
  })
  it('hat mindestens 1 px', () => {
    expect(scaleToFit(10000, 1, 100)).toEqual({ width: 100, height: 1 })
  })
})

describe('imageSizeProblem', () => {
  it('erlaubt normale Größen', () => {
    expect(imageSizeProblem('a'.repeat(400_000), 'b'.repeat(20_000))).toBeNull()
  })
  it('prüft das Hauptbild allein (eigenes Dokument), nicht mehr zusammen mit der Vorschau', () => {
    expect(imageSizeProblem('a'.repeat(MAX_IMAGE_DOC_CHARS - 1), 'b'.repeat(20_000))).toBeNull()
  })
  it('lehnt zu große Bilder und Vorschauen ab', () => {
    expect(imageSizeProblem('a'.repeat(MAX_IMAGE_DOC_CHARS), 'b')).toMatch(/zu groß/)
    expect(imageSizeProblem('a', 'b'.repeat(MAX_THUMB_CHARS))).toMatch(/Vorschaubild/)
  })
})

describe('Datenmenge der Galerie', () => {
  it('lädt bei der höchsten Fotozahl auch im ungünstigsten Fall unter 400 KB (nur Vorschaubilder)', () => {
    // Die Galerie liest nur `images/{id}` (Vorschau < 30 000 Zeichen); das Hauptbild liegt in `imageData`.
    expect(MAX_IMAGES_PER_PATTERN * MAX_THUMB_CHARS).toBeLessThan(400_000)
  })
})
