import { describe, expect, it } from 'vitest'
import { emptyProgress, patternDraftSchema, type PatternDraft } from '@/domain/pattern'
import { locateCurrent, nextRow, setCurrentRow } from '@/domain/progress'
import { counterSections, sectionRowTotal } from '@/domain/structure'
import { exportJson } from './exportJson'
import { exportMarkdown } from './exportMarkdown'
import { importJson } from './importJson'
import { formatImportError, type ImportError, type Result } from './result'
import testteilJson from './__fixtures__/testteil-v2.json?raw'
import walJson from './__fixtures__/wal.json?raw'

type R = Result<PatternDraft, ImportError[]>

function value(r: R): PatternDraft {
  if (!r.ok) throw new Error(r.error.map(formatImportError).join('; '))
  return r.value
}
function errors(r: R): string[] {
  if (r.ok) throw new Error('Fehler erwartet')
  return r.error.map(formatImportError)
}
const warnings = (r: R) => (r.ok ? (r.warnings ?? []).map(formatImportError) : [])

/** Entfernt alle `id`-Felder (rekursiv), damit Entwürfe vergleichbar sind. */
function withoutIds(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutIds)
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => k !== 'id')
        .map(([k, v]) => [k, withoutIds(v)]),
    )
  }
  return value
}

/** Minimale v2-Anleitung mit einem Abschnitt. */
const v2 = (extra: Record<string, unknown>, rows: unknown[] = []) =>
  JSON.stringify({ version: 2, title: 'Test', sections: [{ title: 'A', rows }], ...extra })

describe('Import Version 2: vollständige Anleitung', () => {
  const result = importJson(testteilJson)
  const draft = value(result)

  it('importiert ohne Fehler und Warnungen, Entwurf ist gültig', () => {
    expect(warnings(result)).toEqual([])
    expect(patternDraftSchema.safeParse(draft).success).toBe(true)
  })

  it('übernimmt die neuen Felder', () => {
    expect(draft.gauge).toMatchObject({ stitches: 14, rows: 11, unit: 'cm', stitch: 'Teststich' })
    expect(draft.measurements).toHaveLength(2)
    expect(draft.measurements?.[1]).toEqual({ name: 'Höhe', finished: 40, unit: 'cm' })
    expect(draft.yarnAmount).toMatchObject({ weight: 1200, unit: 'g', skeins: 12 })
    expect(draft.links?.[0].url).toMatch(/^https:/)
    const grundteil = draft.sections[0]
    expect(grundteil.description).toMatch(/Testbeschreibung/)
    expect(grundteil.dimensions).toEqual({ length: 30, width: 20, unit: 'cm' })
    expect(grundteil.rows[0]).toMatchObject({ type: 'step', label: 'Anschlag' })
    expect(draft.sections[1].rows[0].type).toBe('round')
    const group = draft.sections[2].rows[3]
    expect(group).toMatchObject({ type: 'group', label: 'R6–17', repeat: 4, stitchCount: 10 })
    expect(group.rows).toHaveLength(2)
  })

  it('Reihenzähler: Blende hat 38 Reihen, R11 = 8 M, R17 = 10 M', () => {
    const blende = counterSections(draft).find((s) => s.title === 'Blende')!
    expect(sectionRowTotal(blende)).toBe(38)
    const byLabel = (label: string) => blende.rows.find((r) => r.label === label)!
    expect(byLabel('R8').stitchCount).toBe(7)
    expect(byLabel('R11').stitchCount).toBe(8)
    expect(byLabel('R17').stitchCount).toBe(10)
    expect(byLabel('R22').stitchCount).toBe(9)
    expect(byLabel('R31').stitchCount).toBe(6)
    expect(byLabel('R11').group).toMatchObject({ label: 'R6–17', pass: 2, passes: 4 })
  })

  it('Reihenzähler zeigt laufende Reihennummer; Schritte zählen nicht', () => {
    const blende = counterSections(draft).find((s) => s.title === 'Blende')!
    const r11 = blende.rows.find((r) => r.label === 'R11')!
    let progress = setCurrentRow(draft, emptyProgress(), r11.id)
    let pos = locateCurrent(draft, progress)!
    expect(pos.row.label).toBe('R11')
    expect(pos.row.stitchCount).toBe(8)
    expect(pos.rowNumber).toBe(11)
    expect(pos.rowTotal).toBe(38)
    progress = nextRow(draft, progress)
    pos = locateCurrent(draft, progress)!
    expect(pos.row.label).toBe('R12')
    // Anschlag ist ein Schritt ohne Reihennummer
    const anschlag = blende.rows[0]
    progress = setCurrentRow(draft, emptyProgress(), anschlag.id)
    expect(locateCurrent(draft, progress)!.rowNumber).toBeUndefined()
  })

  it('Export schreibt Version 2; Re-Import ergibt dieselben Daten', () => {
    const json = exportJson(draft)
    expect(JSON.parse(json).version).toBe(2)
    const again = importJson(json)
    expect(warnings(again)).toEqual([])
    expect(withoutIds(value(again))).toEqual(withoutIds(draft))
  })

  it('Markdown-Export enthält Gruppe und Reihen', () => {
    const md = exportMarkdown(draft)
    expect(md).toContain('- R6–17: Zunahmeteil (10) x4')
    expect(md).toContain('  - glatt häkeln (+0 M) x2')
    expect(md).toContain('gauge: "14 M × 11 R = 10 × 10 cm')
  })
})

describe('Import Version 1 bleibt unverändert', () => {
  it('Wal importiert ohne Warnungen; Export als v2 und Re-Import ergibt dieselben Daten', () => {
    const r = importJson(walJson)
    const d = value(r)
    expect(warnings(r)).toEqual([])
    expect(d.sections[0].rows[0]).not.toHaveProperty('type')
    const json = exportJson(d)
    expect(JSON.parse(json).version).toBe(2)
    expect(withoutIds(value(importJson(json)))).toEqual(withoutIds(d))
  })
  it('v1 ignoriert unbekannte Felder weiterhin', () => {
    expect(value(importJson(JSON.stringify({ version: 1, title: 'x', foo: 1 }))).title).toBe('x')
  })
  it('unbekannte Version wird abgelehnt', () => {
    expect(errors(importJson(JSON.stringify({ version: 3, title: 'x' })))).toEqual([
      'version: Ungültiger Wert (erlaubt: 1, 2).',
    ])
  })
})

describe('Validierung Version 2', () => {
  it('lehnt unbekannte Felder mit Pfad ab', () => {
    expect(errors(importJson(v2({ foo: 1 })))).toEqual(['foo: Unbekanntes Feld.'])
    expect(errors(importJson(v2({}, [{ instruction: 'a', farbe: 'rot' }])))).toEqual([
      'sections[0].rows[0].farbe: Unbekanntes Feld.',
    ])
  })
  it('stitchChange außerhalb einer Gruppe', () => {
    expect(errors(importJson(v2({}, [{ instruction: 'a', stitchChange: 1 }])))).toEqual([
      'sections[0].rows[0].stitchChange: Nur innerhalb einer Gruppe („type": "group“) erlaubt.',
    ])
  })
  it('stitchChange muss ganze Zahl sein', () => {
    const rows = [{ type: 'group', repeat: 2, rows: [{ instruction: 'a', stitchChange: 1.5 }] }]
    expect(errors(importJson(v2({}, rows)))).toEqual([
      'sections[0].rows[0].rows[0].stitchChange: muss ganze Zahl sein',
    ])
  })
  it('step ohne stitchCount und repeat', () => {
    const rows = [{ type: 'step', instruction: 'Nähen', stitchCount: 3, repeat: 2 }]
    expect(errors(importJson(v2({}, rows)))).toEqual([
      'sections[0].rows[0].stitchCount: Bei „step“ nicht erlaubt.',
      'sections[0].rows[0].repeat: Bei „step“ nicht erlaubt.',
    ])
  })
  it('keine verschachtelten Gruppen, keine Schritte in Gruppen, Gruppe nicht leer', () => {
    const rows = [
      {
        type: 'group',
        rows: [
          { type: 'group', instruction: 'x', rows: [] },
          { type: 'step', instruction: 'y' },
        ],
      },
      { type: 'group', rows: [] },
    ]
    expect(errors(importJson(v2({}, rows)))).toEqual([
      'sections[0].rows[0].rows[0].type: In einer Gruppe sind nur „row“ und „round“ erlaubt.',
      'sections[0].rows[0].rows[1].type: In einer Gruppe sind nur „row“ und „round“ erlaubt.',
      'sections[0].rows[1].rows: Eine Gruppe braucht mindestens eine Reihe.',
    ])
  })
  it('instruction ist bei Reihen Pflicht, bei Gruppen nicht', () => {
    expect(errors(importJson(v2({}, [{ label: 'R1' }])))).toEqual([
      'sections[0].rows[0].instruction: Pflichtfeld fehlt.',
    ])
  })
  it('falsche Einheit, Link ohne http und Maschenprobe mit Pfad', () => {
    const e = errors(
      importJson(
        v2({
          gauge: { stitches: 'zehn', unit: 'mm' },
          links: [{ url: 'javascript:alert(1)' }],
        }),
      ),
    )
    expect(e).toContain('links[0].url: muss mit http:// oder https:// beginnen')
    // Maschenprobe wird nach dem Schema geprüft
    const g = errors(importJson(v2({ gauge: { stitches: 'zehn' } })))
    expect(g[0]).toMatch(/^gauge\.stitches: Falscher Typ/)
  })
  it('null gilt als fehlendes Feld', () => {
    expect(
      value(importJson(v2({ description: null }, [{ instruction: 'a', label: null }]))).sections[0]
        .rows[0].label,
    ).toBe('R1')
  })
})

describe('Warnungen Version 2', () => {
  it('Maschenzahl der Gruppe geht nicht auf', () => {
    const rows = [
      { label: 'R1', instruction: 'a', stitchCount: 8 },
      {
        type: 'group',
        label: 'R2–7',
        repeat: 3,
        stitchCount: 12,
        rows: [{ instruction: 'zun', stitchChange: 1 }, { instruction: 'b' }],
      },
    ]
    const r = importJson(v2({}, rows))
    expect(r.ok).toBe(true)
    expect(warnings(r)).toEqual([
      'sections[0].rows[1].stitchCount: Maschenzahl geht nicht auf: 8 + 1 × 3 = 11, angegeben sind 12.',
    ])
  })
  it('Bereich im Label passt nicht zu den Reihen (auch bei normalen Reihen)', () => {
    const rows = [
      { label: 'R1–5', instruction: 'a', repeat: 4 },
      { type: 'group', label: 'R6–9', repeat: 2, rows: [{ instruction: 'b', repeat: 3 }] },
    ]
    expect(warnings(importJson(v2({}, rows)))).toEqual([
      'sections[0].rows[0].label: „R1–5“ umfasst 5 Reihen, eingetragen sind 4.',
      'sections[0].rows[1].label: „R6–9“ umfasst 4 Reihen, eingetragen sind 6.',
    ])
  })
})

describe('Größen', () => {
  const sizedRows = [
    {
      label: 'R1',
      instruction: { S: 'a S', M: 'a M', L: 'a L' },
      stitchCount: { S: 54, M: 60, L: 66 },
    },
    {
      label: { S: 'R2–5', M: 'R2–6', L: 'R2–7' },
      instruction: 'b',
      stitchCount: { S: 54, M: 60, L: 66 },
      repeat: { S: 4, M: 5, L: 6 },
    },
    {
      type: 'group',
      repeat: { S: 2, M: 3, L: 4 },
      stitchCount: { S: 56, M: 63, L: 70 },
      rows: [{ instruction: 'zun', stitchChange: 1 }],
    },
  ]
  const sized = v2(
    { sizes: ['S', 'M', 'L'], measurements: [{ name: 'Brust', body: { S: 90, M: 100, L: 110 } }] },
    sizedRows,
  )

  it('importiert Werte pro Größe ohne Warnungen', () => {
    const r = importJson(sized)
    const d = value(r)
    expect(warnings(r)).toEqual([])
    expect(d.sizes).toEqual(['S', 'M', 'L'])
    expect(d.sections[0].rows[0].stitchCount).toEqual({ S: 54, M: 60, L: 66 })
  })

  it('Zähler rechnet mit der gewählten Größe', () => {
    const d = value(importJson(sized))
    const m = counterSections(d, { size: 'M' })[0]
    expect(m.rows[0]).toMatchObject({ instruction: 'a M', stitchCount: 60 })
    expect(m.rows[1]).toMatchObject({ label: 'R2–6', repeat: 5 })
    expect(m.rows.slice(2).map((r) => r.stitchCount)).toEqual([61, 62, 63])
    expect(sectionRowTotal(m)).toBe(1 + 5 + 3)
    // ohne gewählte Größe: erste Größe
    expect(counterSections(d)[0].rows[0].stitchCount).toBe(54)
    const l = counterSections(d, { size: 'L' })[0]
    expect(l.rows).toHaveLength(2 + 4)
  })

  it('Export und Re-Import mit Größen ergibt dieselben Daten', () => {
    const d = value(importJson(sized))
    expect(withoutIds(value(importJson(exportJson(d))))).toEqual(withoutIds(d))
  })

  it('meldet fehlende und unbekannte Größen sowie Objekte ohne sizes', () => {
    const e = errors(
      importJson(v2({ sizes: ['S', 'M'] }, [{ instruction: 'a', stitchCount: { S: 1, XL: 2 } }])),
    )
    expect(e).toEqual([
      'sections[0].rows[0].stitchCount: Unbekannte Größe: XL.',
      'sections[0].rows[0].stitchCount: Größe fehlt: M.',
    ])
    expect(errors(importJson(v2({}, [{ instruction: 'a', stitchCount: { S: 1 } }])))).toEqual([
      'sections[0].rows[0].stitchCount: Ein Objekt pro Größe ist nur mit „sizes“ erlaubt.',
    ])
  })

  it('Warnungen nennen die Größe', () => {
    const rows = [
      { label: 'R1', instruction: 'a', stitchCount: { S: 10, M: 12 } },
      { label: 'R2–4', instruction: 'b', repeat: { S: 3, M: 4 } },
    ]
    expect(warnings(importJson(v2({ sizes: ['S', 'M'] }, rows)))).toEqual([
      'sections[0].rows[1].label: „R2–4“ umfasst 3 Reihen, eingetragen sind 4. (Größe M)',
    ])
  })
})
