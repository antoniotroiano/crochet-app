import { describe, expect, it } from 'vitest'
import { prepareForSave, validateDraft } from './editor'
import { emptyProgress, type PatternDraft, type Row, type Section } from './pattern'
import { cleanProgress, locateCurrent, nextRow, percentDone, prevRow } from './progress'
import {
  activeSize,
  counterSections,
  parseLabelRange,
  pickSize,
  structureWarnings,
} from './structure'

const group: Row = {
  id: 'g',
  type: 'group',
  label: 'R3–6',
  instruction: '2-mal: 1 R zun, 1 R glatt',
  repeat: 2,
  stitchCount: 12,
  rows: [
    { id: 'z', label: '', instruction: 'zun', stitchChange: 2 },
    { id: 'n', label: '', instruction: 'glatt', stitchChange: 0 },
  ],
}
const section: Section = {
  id: 's',
  title: 'Teil',
  rows: [
    { id: 'a', type: 'step', label: 'Anschlag', instruction: '10 Lm' },
    { id: 'b', label: 'R1–2', instruction: '8 fM', stitchCount: 8, repeat: 2 },
    group,
    { id: 'c', label: 'R7', instruction: '12 fM', stitchCount: 12 },
  ],
}
const pattern = { sections: [section] }

describe('parseLabelRange und pickSize', () => {
  it('erkennt Bereiche mit Gedankenstrich und Bindestrich', () => {
    expect(parseLabelRange('R28–57')).toEqual({ prefix: 'R', from: 28, to: 57 })
    expect(parseLabelRange('Rd 3-8')).toEqual({ prefix: 'Rd ', from: 3, to: 8 })
    expect(parseLabelRange('R5')).toBeNull()
    expect(parseLabelRange('R9–3')).toBeNull()
  })
  it('wählt den Wert der Größe, sonst den ersten', () => {
    expect(pickSize(5, 'M')).toBe(5)
    expect(pickSize({ S: 1, M: 2 }, 'M')).toBe(2)
    expect(pickSize({ S: 1, M: 2 }, undefined)).toBe(1)
    expect(activeSize({ sizes: ['S', 'M'] }, { size: 'X' })).toBe('S')
    expect(activeSize({}, { size: 'M' })).toBeUndefined()
  })
})

describe('Gruppen im Reihenzähler', () => {
  it('löst die Gruppe in Einzelreihen mit Labels und Maschenzahl auf', () => {
    const rows = counterSections(pattern)[0].rows
    expect(rows.map((r) => [r.label, r.stitchCount ?? null])).toEqual([
      ['Anschlag', null],
      ['R1–2', 8],
      ['R3', 10],
      ['R4', 10],
      ['R5', 12],
      ['R6', 12],
      ['R7', 12],
    ])
    expect(rows[0].type).toBe('step')
    expect(rows[4].group).toMatchObject({ id: 'g', pass: 2, passes: 2 })
  })

  it('geht mit Weiter/Zurück durch Schritt, Wiederholung und Gruppe', () => {
    let p = emptyProgress()
    const labels: string[] = []
    for (let i = 0; i < 8; i++) {
      const pos = locateCurrent(pattern, p)!
      labels.push(`${pos.row.label}:${pos.rowNumber ?? '-'}`)
      p = nextRow(pattern, p)
    }
    expect(labels).toEqual([
      'Anschlag:-',
      'R1–2:1',
      'R1–2:2',
      'R3:3',
      'R4:4',
      'R5:5',
      'R6:6',
      'R7:7',
    ])
    expect(p.status).toBe('fertig')
    expect(percentDone(pattern, p)).toBe(100)
    p = prevRow(pattern, p)
    expect(locateCurrent(pattern, p)!.row.label).toBe('R7')
    p = prevRow(pattern, prevRow(pattern, p))
    expect(locateCurrent(pattern, p)!.row.label).toBe('R5')
    expect(locateCurrent(pattern, p)!.rowTotal).toBe(7)
  })

  it('Größenwechsel: Cursor in einer nicht mehr vorhandenen Gruppenreihe wird bereinigt', () => {
    const sized = {
      sizes: ['S', 'M'],
      sections: [{ ...section, rows: [{ ...group, repeat: { S: 1, M: 2 }, label: '' }] }],
    }
    const m = counterSections(sized, { size: 'M' })[0].rows
    expect(m).toHaveLength(4)
    const atLast = {
      ...emptyProgress(),
      size: 'M',
      rowId: m[3].id,
      doneRowIds: m.slice(0, 3).map((r) => r.id),
    }
    const toS = cleanProgress(sized, { ...atLast, size: 'S' })
    expect(toS.rowId).toBeUndefined()
    expect(toS.doneRowIds).toEqual(m.slice(0, 2).map((r) => r.id))
  })
})

describe('structureWarnings', () => {
  it('meldet nichts, wenn alles aufgeht', () => {
    expect(structureWarnings(pattern)).toEqual([])
  })
  it('meldet falsche Endmaschenzahl und Bereich', () => {
    const bad = {
      sections: [
        { ...section, rows: [section.rows[1], { ...group, stitchCount: 13, label: 'R3–8' }] },
      ],
    }
    expect(structureWarnings(bad).map((w) => w.path)).toEqual([
      'sections[0].rows[1].stitchCount',
      'sections[0].rows[1].label',
    ])
  })
})

describe('Editor mit Version-2-Daten', () => {
  const draft: PatternDraft = {
    title: 'Jacke',
    tags: [],
    materials: [],
    gauge: { stitches: 10, rows: 9 },
    measurements: [{ name: 'Brust', body: 100 }],
    sizes: ['S', 'M'],
    sections: [
      {
        ...section,
        description: '  Quer.  ',
        rows: [...section.rows, { id: 'x', label: 'R8', instruction: { S: 'a', M: 'b' } }],
      },
    ],
    source: 'import',
    progress: emptyProgress(),
  }
  it('prepareForSave lässt Gruppen, Werte pro Größe und neue Felder unverändert', () => {
    const saved = prepareForSave(draft)
    expect(saved.gauge).toEqual(draft.gauge)
    expect(saved.measurements).toEqual(draft.measurements)
    expect(saved.sections[0].description).toBe('Quer.')
    expect(saved.sections[0].rows[2]).toEqual(group)
    expect(saved.sections[0].rows[4].instruction).toEqual({ S: 'a', M: 'b' })
  })
  it('validateDraft verlangt keine Anweisung bei Gruppen', () => {
    expect(
      validateDraft({
        ...draft,
        sections: [{ ...draft.sections[0], rows: [{ ...group, instruction: '' }] }],
      }),
    ).toEqual({})
  })
})
