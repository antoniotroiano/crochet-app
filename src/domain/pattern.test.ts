import { describe, expect, it } from 'vitest'
import {
  countRows,
  createEmptyPattern,
  emptyProgress,
  limitProblems,
  MAX_MATERIALS,
  MAX_SECTIONS,
  MAX_TAGS,
  MAX_TEXT_LENGTH,
  MAX_TITLE_LENGTH,
  normalizeTags,
  patternDraftSchema,
  patternSchema,
} from './pattern'

describe('normalizeTags', () => {
  it('trimmt, setzt klein und entfernt Duplikate und Leeres', () => {
    expect(normalizeTags([' Tier ', 'tier', 'MEER', '', '  '])).toEqual(['tier', 'meer'])
  })
  it('wandelt Kommas in Leerzeichen um und fasst Leerraum zusammen', () => {
    expect(normalizeTags(['Tier, Meer', 'a,,b', ',', 'zwei   Wörter'])).toEqual([
      'tier meer',
      'a b',
      'zwei wörter',
    ])
  })
  it('liefert bei leerer Liste eine leere Liste', () => {
    expect(normalizeTags([])).toEqual([])
  })
})

describe('createEmptyPattern / emptyProgress', () => {
  it('erzeugt einen Entwurf mit einem leeren Abschnitt', () => {
    const p = createEmptyPattern()
    expect(p.sections).toHaveLength(1)
    expect(p.source).toBe('manual')
    expect(p.progress).toEqual(emptyProgress())
  })
  it('emptyProgress ist offen und leer', () => {
    expect(emptyProgress()).toEqual({
      repeatDone: 0,
      doneRowIds: [],
      freeCounter: 0,
      status: 'offen',
    })
  })
})

describe('countRows', () => {
  it('zählt Reihen über alle Abschnitte, auch leere Abschnitte', () => {
    expect(countRows({ sections: [] })).toBe(0)
    expect(
      countRows({
        sections: [
          { id: 'a', title: 'A', rows: [{ id: '1', label: 'R1', instruction: 'x', repeat: 3 }] },
          { id: 'b', title: 'B', rows: [] },
          {
            id: 'c',
            title: 'C',
            rows: [
              { id: '2', label: 'R2', instruction: 'y' },
              { id: '3', label: 'R3', instruction: 'z' },
            ],
          },
        ],
      }),
    ).toBe(3)
  })
})

describe('Schemas', () => {
  const draft = {
    title: 'Wal',
    tags: ['tier'],
    materials: [],
    sections: [{ id: 's', title: 'Körper', rows: [{ id: 'r', label: 'R1', instruction: '6 fM' }] }],
    source: 'import' as const,
    progress: emptyProgress(),
  }
  it('akzeptiert einen gültigen Entwurf', () => {
    expect(patternDraftSchema.safeParse(draft).success).toBe(true)
  })
  it('lehnt leeren Titel ab', () => {
    expect(patternDraftSchema.safeParse({ ...draft, title: '  ' }).success).toBe(false)
  })
  it('lehnt repeat < 1 und ungültige Schwierigkeit ab', () => {
    const bad = {
      ...draft,
      sections: [
        { id: 's', title: 'x', rows: [{ id: 'r', label: 'R', instruction: 'i', repeat: 0 }] },
      ],
    }
    expect(patternDraftSchema.safeParse(bad).success).toBe(false)
    expect(patternDraftSchema.safeParse({ ...draft, difficulty: 'profi' }).success).toBe(false)
  })
  it('Pattern verlangt id, ownerId und Zeitstempel', () => {
    expect(patternSchema.safeParse(draft).success).toBe(false)
    expect(
      patternSchema.safeParse({ ...draft, id: 'p', ownerId: 'u', createdAt: 1, updatedAt: 2 })
        .success,
    ).toBe(true)
  })
})

describe('limitProblems', () => {
  const ok = () => createEmptyPattern()
  const paths = (d: Parameters<typeof limitProblems>[0]) => limitProblems(d).map((p) => p.path)

  it('akzeptiert Werte genau an der Grenze', () => {
    expect(
      limitProblems({
        ...ok(),
        title: 'x'.repeat(MAX_TITLE_LENGTH),
        description: 'x'.repeat(MAX_TEXT_LENGTH),
        notes: 'x'.repeat(MAX_TEXT_LENGTH),
        tags: Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`),
        materials: Array.from({ length: MAX_MATERIALS }, (_, i) => `m${i}`),
        sections: Array.from({ length: MAX_SECTIONS }, (_, i) => ({
          id: `s${i}`,
          title: '',
          rows: [],
        })),
      }),
    ).toEqual([])
  })
  it('meldet jede Überschreitung mit deutschem Text', () => {
    const problems = limitProblems({
      ...ok(),
      title: 'x'.repeat(MAX_TITLE_LENGTH + 1),
      description: 'x'.repeat(MAX_TEXT_LENGTH + 1),
      notes: 'x'.repeat(MAX_TEXT_LENGTH + 1),
      tags: Array.from({ length: MAX_TAGS + 1 }, (_, i) => `t${i}`),
      materials: Array.from({ length: MAX_MATERIALS + 1 }, (_, i) => `m${i}`),
      sections: Array.from({ length: MAX_SECTIONS + 1 }, (_, i) => ({
        id: `s${i}`,
        title: '',
        rows: [],
      })),
    })
    expect(problems.map((p) => p.path)).toEqual([
      'title',
      'description',
      'notes',
      'tags',
      'materials',
      'sections',
    ])
    expect(problems[0].message).toBe('Der Titel ist zu lang (höchstens 199 Zeichen).')
  })
  it('zählt den Titel getrimmt', () => {
    expect(paths({ ...ok(), title: ` ${'x'.repeat(MAX_TITLE_LENGTH)} ` })).toEqual([])
  })
})
