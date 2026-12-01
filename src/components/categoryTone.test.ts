import { describe, expect, it } from 'vitest'
import { categoryTone } from './categoryTone'

describe('categoryTone', () => {
  it('liefert für dieselbe Kategorie immer dieselbe Farbe (ohne Groß-/Kleinschreibung)', () => {
    expect(categoryTone('Amigurumi')).toBe(categoryTone(' amigurumi '))
  })
  it('nimmt ohne Kategorie die neutrale Farbe', () => {
    expect(categoryTone(undefined)).toBe(categoryTone('  '))
    expect(categoryTone(undefined)).toContain('stone')
  })
  it('verteilt verschiedene Kategorien auf mehrere Farben', () => {
    const tones = new Set(
      ['Amigurumi', 'Decke', 'Mütze', 'Tasche', 'Schal', 'Top'].map(categoryTone),
    )
    expect(tones.size).toBeGreaterThan(1)
  })
})
