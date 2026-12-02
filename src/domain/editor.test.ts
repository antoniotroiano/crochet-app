import { describe, expect, it } from 'vitest'
import {
  abbreviationsToRows,
  draftFromPattern,
  overriddenAbbreviationRows,
  duplicateRow,
  insertAfter,
  moveItem,
  prepareForSave,
  rowsToAbbreviations,
  validateDraft,
} from './editor'
import { createEmptyPattern, emptyProgress, type Pattern, type PatternDraft } from './pattern'

function draftWith(rows: { id: string; label?: string; instruction?: string }[]): PatternDraft {
  return {
    ...createEmptyPattern(),
    title: 'Wal',
    sections: [
      {
        id: 's1',
        title: 'Körper',
        rows: rows.map((r) => ({
          id: r.id,
          label: r.label ?? r.id,
          instruction: r.instruction ?? 'fM',
        })),
      },
    ],
  }
}

describe('moveItem / insertAfter', () => {
  it('verschiebt nach oben und unten', () => {
    expect(moveItem([1, 2, 3], 0, 1)).toEqual([2, 1, 3])
    expect(moveItem([1, 2, 3], 2, -1)).toEqual([1, 3, 2])
  })
  it('lässt Randfälle unverändert', () => {
    expect(moveItem([1, 2, 3], 0, -1)).toEqual([1, 2, 3])
    expect(moveItem([1, 2, 3], 2, 1)).toEqual([1, 2, 3])
    expect(moveItem([], 0, 1)).toEqual([])
  })
  it('fügt nach einer Position ein', () => {
    expect(insertAfter([1, 3], 0, 2)).toEqual([1, 2, 3])
  })
})

describe('duplicateRow', () => {
  it('kopiert mit neuer id', () => {
    const row = { id: 'a', label: 'R1', instruction: '6 fM', repeat: 2 }
    const copy = duplicateRow(row)
    expect(copy.id).not.toBe('a')
    expect({ ...copy, id: 'a' }).toEqual(row)
  })
})

describe('prepareForSave', () => {
  it('trimmt, leert leere Felder und normalisiert Tags', () => {
    const d = {
      ...draftWith([{ id: 'r1', label: ' R1 ', instruction: ' 6 fM ' }]),
      title: '  Wal ',
      yarn: '   ',
      tags: [' Tier ', 'tier', ''],
      materials: [' Füllwatte ', ''],
    }
    const p = prepareForSave(d)
    expect(p.title).toBe('Wal')
    expect(p.yarn).toBeUndefined()
    expect(p.tags).toEqual(['tier'])
    expect(p.materials).toEqual(['Füllwatte'])
    expect(p.sections[0].rows[0]).toMatchObject({ label: 'R1', instruction: '6 fM' })
  })
  it('bereinigt doneRowIds gelöschter Reihen und den Cursor', () => {
    const d: PatternDraft = {
      ...draftWith([{ id: 'r1' }, { id: 'r3' }]),
      progress: {
        ...emptyProgress(),
        doneRowIds: ['r1', 'r2'],
        rowId: 'r2',
        sectionId: 's1',
        repeatDone: 1,
        status: 'in_arbeit',
      },
    }
    const p = prepareForSave(d)
    expect(p.progress.doneRowIds).toEqual(['r1'])
    expect(p.progress.rowId).toBeUndefined()
    expect(p.progress.repeatDone).toBe(0)
    expect(p.progress.status).toBe('in_arbeit')
  })
  it('Status wird „offen“, wenn nichts mehr übrig ist', () => {
    const d: PatternDraft = {
      ...draftWith([{ id: 'r3' }]),
      progress: { ...emptyProgress(), doneRowIds: ['r1'], status: 'fertig' },
    }
    expect(prepareForSave(d).progress.status).toBe('offen')
  })
})

describe('validateDraft', () => {
  it('verlangt einen Titel', () => {
    expect(validateDraft({ ...draftWith([]), title: '  ' }).title).toBeDefined()
  })
  it('meldet leere Anweisungen am Feld', () => {
    const errors = validateDraft(draftWith([{ id: 'r1', instruction: ' ' }]))
    expect(Object.keys(errors)).toEqual(['sections.0.rows.0.instruction'])
  })
  it('meldet ungültige Zahlen', () => {
    const d = draftWith([{ id: 'r1' }])
    d.sections[0].rows[0].repeat = 0
    expect(validateDraft(d)['sections.0.rows.0.repeat']).toBeDefined()
  })
  it('gültiger Entwurf → keine Fehler', () => {
    expect(validateDraft(draftWith([{ id: 'r1' }]))).toEqual({})
  })
})

describe('validateDraft: Grenzen des Datenspeichers', () => {
  const base = (): PatternDraft => ({ ...createEmptyPattern(), title: 'Wal' })
  it('meldet zu langen Titel, zu lange Texte und zu viele Einträge', () => {
    const errors = validateDraft({
      ...base(),
      title: 'x'.repeat(250),
      description: 'x'.repeat(100_000),
      notes: 'x'.repeat(100_000),
      tags: Array.from({ length: 51 }, (_, i) => `t${i}`),
    })
    expect(errors.title).toBe('Der Titel ist zu lang (höchstens 199 Zeichen).')
    expect(errors.description).toMatch(/zu lang/)
    expect(errors.notes).toMatch(/zu lang/)
    expect(errors.tags).toMatch(/Zu viele Tags/)
  })
  it('lässt Werte an der Grenze durch', () => {
    expect(validateDraft({ ...base(), title: 'x'.repeat(199) })).toEqual({})
  })
})

describe('draftFromPattern', () => {
  it('entfernt id, ownerId und Zeitstempel', () => {
    const pattern: Pattern = {
      ...createEmptyPattern(),
      id: 'p1',
      ownerId: 'u1',
      title: 'Wal',
      createdAt: 1,
      updatedAt: 2,
    }
    const draft = draftFromPattern(pattern)
    expect(draft).not.toHaveProperty('id')
    expect(draft).not.toHaveProperty('createdAt')
    expect(draft.title).toBe('Wal')
  })
})

describe('Abkürzungen', () => {
  it('Wörterbuch → Zeilen → Wörterbuch bleibt gleich', () => {
    const rows = abbreviationsToRows({ fM: 'feste Masche', zun: 'Zunahme' })
    expect(rows.map(({ key, value }) => [key, value])).toEqual([
      ['fM', 'feste Masche'],
      ['zun', 'Zunahme'],
    ])
    expect(new Set(rows.map((r) => r.id)).size).toBe(2)
    expect(rowsToAbbreviations(rows)).toEqual({ fM: 'feste Masche', zun: 'Zunahme' })
  })
  it('trimmt, überspringt leere Schlüssel und liefert bei nichts undefined', () => {
    expect(
      rowsToAbbreviations([
        { key: ' fM ', value: ' feste Masche ' },
        { key: ' ', value: 'x' },
      ]),
    ).toEqual({
      fM: 'feste Masche',
    })
    expect(rowsToAbbreviations([{ key: '', value: '' }])).toBeUndefined()
    expect(rowsToAbbreviations([])).toBeUndefined()
  })
  it('markiert überschriebene Zeilen; bei Doppelten gewinnt die letzte', () => {
    const rows = [
      { key: 'fM', value: 'a' },
      { key: ' fM', value: 'b' },
      { key: 'Lm', value: 'c' },
    ]
    expect([...overriddenAbbreviationRows(rows)]).toEqual([0])
    expect(rowsToAbbreviations(rows)).toEqual({ fM: 'b', Lm: 'c' })
  })
  it('prepareForSave bereinigt Abkürzungen und lässt leere weg', () => {
    const d = draftWith([{ id: 'r1' }])
    expect(
      prepareForSave({ ...d, abbreviations: { ' fM ': ' feste Masche ', '': 'x' } }).abbreviations,
    ).toEqual({
      fM: 'feste Masche',
    })
    expect(prepareForSave({ ...d, abbreviations: { '': 'x' } }).abbreviations).toBeUndefined()
  })
})
