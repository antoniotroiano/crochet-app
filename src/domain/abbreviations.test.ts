import { describe, expect, it } from 'vitest'
import { splitAbbreviations } from './abbreviations'

const abbr = { fM: 'feste Masche', zun: 'Zunahme', M: 'Masche', 'Lm-Bogen': 'Luftmaschenbogen' }

describe('splitAbbreviations', () => {
  it('liefert ohne Abkürzungen oder bei leerem Text ein Stück', () => {
    expect(splitAbbreviations('6 fM', undefined)).toEqual([{ text: '6 fM' }])
    expect(splitAbbreviations('6 fM', {})).toEqual([{ text: '6 fM' }])
    expect(splitAbbreviations('', abbr)).toEqual([{ text: '' }])
  })

  it('findet ganze Wörter und behält den Text dazwischen', () => {
    expect(splitAbbreviations('6 fM in Fadenring', abbr)).toEqual([
      { text: '6 ' },
      { text: 'fM', abbreviation: 'fM' },
      { text: ' in Fadenring' },
    ])
  })

  it('findet mehrere Treffer, auch am Anfang und Ende', () => {
    const parts = splitAbbreviations('zun, fM, zun', abbr)
    expect(parts.map((p) => p.abbreviation)).toEqual(['zun', undefined, 'fM', undefined, 'zun'])
    expect(parts.map((p) => p.text).join('')).toBe('zun, fM, zun')
  })

  it('trifft keine Wortteile und beachtet Groß-/Kleinschreibung', () => {
    expect(splitAbbreviations('Masche, zunehmen, fm', abbr)).toEqual([
      { text: 'Masche, zunehmen, fm' },
    ])
    expect(splitAbbreviations('jede M', abbr).at(-1)).toEqual({ text: 'M', abbreviation: 'M' })
  })

  it('bevorzugt längere Schlüssel und kommt mit Sonderzeichen klar', () => {
    expect(splitAbbreviations('2 fM in Lm-Bogen', abbr).filter((p) => p.abbreviation)).toEqual([
      { text: 'fM', abbreviation: 'fM' },
      { text: 'Lm-Bogen', abbreviation: 'Lm-Bogen' },
    ])
    // Regex-Zeichen im Schlüssel werden wörtlich genommen
    const special = { '(b)': 'Klammer', '.*': 'x' }
    expect(splitAbbreviations('a (b) c', special).filter((p) => p.abbreviation)).toEqual([
      { text: '(b)', abbreviation: '(b)' },
    ])
    expect(splitAbbreviations('abc xyz', special)).toEqual([{ text: 'abc xyz' }])
  })
})
