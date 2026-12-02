import { describe, expect, it } from 'vitest'
import docs from '../../docs/import-format.md?raw'
import { patternDraftSchema, type PatternDraft } from '@/domain/pattern'
import { AI_PROMPT_TEMPLATE, buildAiPrompt } from './aiPrompt'
import { exportJson } from './exportJson'
import { exportMarkdown } from './exportMarkdown'
import { importAuto } from './importAuto'
import { importJson } from './importJson'
import { importMarkdown, parseRowLine } from './importMarkdown'
import { formatImportError, type ImportError, type Result } from './result'
import walJson from './__fixtures__/wal.json?raw'
import walMd from './__fixtures__/wal.md?raw'

type R = Result<PatternDraft, ImportError[]>

function value(r: R): PatternDraft {
  if (!r.ok) throw new Error(r.error.map(formatImportError).join('; '))
  return r.value
}
function errors(r: R): ImportError[] {
  if (r.ok) throw new Error('Fehler erwartet')
  return r.error
}
/** Entfernt IDs, damit Entwürfe vergleichbar sind. */
function strip(d: PatternDraft) {
  return {
    ...d,
    sections: d.sections.map((s) => {
      const section: Record<string, unknown> = { ...s, rows: s.rows.map((r) => omitId(r)) }
      delete section.id
      return section
    }),
  }
}
function omitId<T extends { id: string }>(o: T): Omit<T, 'id'> {
  const copy: Partial<T> = { ...o }
  delete copy.id
  return copy as Omit<T, 'id'>
}

const expectedWal = {
  title: 'Kleiner Wal',
  description: 'Ein Amigurumi-Wal, ca. 12 cm.',
  category: 'Amigurumi',
  tags: ['tier', 'meer'],
  difficulty: 'anfaenger',
  hookSize: '3 mm',
  yarn: 'Baumwolle, Lauflänge 125 m/50 g',
  materials: ['Füllwatte', 'Sicherheitsaugen 8 mm'],
  abbreviations: { fM: 'feste Masche', zun: 'Zunahme' },
  sections: [
    {
      title: 'Körper',
      rows: [
        { label: 'R1', instruction: '6 fM in Fadenring', stitchCount: 6 },
        { label: 'R2', instruction: '6 zun', stitchCount: 12 },
        { label: 'R3–5', instruction: '12 fM', stitchCount: 12, repeat: 3 },
      ],
    },
  ],
  notes: 'Optional, Markdown erlaubt.',
  source: 'import',
  progress: { repeatDone: 0, doneRowIds: [], freeCounter: 0, status: 'offen' },
}

describe('Grenzen des Datenspeichers beim Import', () => {
  const tooLong = 'Der Titel ist zu lang (höchstens 199 Zeichen).'
  it('JSON: Titel mit 250 Zeichen wird abgelehnt', () => {
    const json = JSON.stringify({ title: 'x'.repeat(250) })
    expect(errors(importJson(json))).toEqual([{ path: 'title', message: tooLong }])
    expect(importJson(JSON.stringify({ title: 'x'.repeat(199) })).ok).toBe(true)
  })
  it('JSON: zu viele Tags und zu lange Notiz', () => {
    const json = JSON.stringify({
      title: 'x',
      tags: Array.from({ length: 60 }, (_, i) => `t${i}`),
      notes: 'x'.repeat(100_000),
    })
    expect(errors(importJson(json)).map((e) => e.path)).toEqual(['notes', 'tags'])
  })
  it('Markdown: Titel mit 250 Zeichen wird abgelehnt', () => {
    expect(errors(importMarkdown(`# ${'x'.repeat(250)}\n`))).toEqual([
      { path: 'title', message: tooLong },
    ])
  })
})

describe('importJson', () => {
  it('liest die Beispieldatei, erzeugt IDs und gültigen Entwurf', () => {
    const d = value(importJson(walJson))
    expect(strip(d)).toEqual(expectedWal)
    const ids = d.sections.flatMap((s) => [s.id, ...s.rows.map((r) => r.id)])
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids.every(Boolean)).toBe(true)
    expect(patternDraftSchema.safeParse(d).success).toBe(true)
  })
  it('meldet kaputtes JSON verständlich', () => {
    const e = errors(importJson('{ "title": '))
    expect(e[0].message).toMatch(/kein gültiges JSON/)
  })
  it('meldet fehlenden Titel mit Pfad', () => {
    const e = errors(importJson('{"sections": []}'))
    expect(e).toEqual([{ path: 'title', message: 'Pflichtfeld fehlt.' }])
  })
  it('meldet leeren Titel', () => {
    expect(errors(importJson('{"title": "  "}'))[0]).toEqual({
      path: 'title',
      message: 'Darf nicht leer sein.',
    })
  })
  it('meldet Fehler mit vollständigem Feldpfad', () => {
    const json = JSON.stringify({
      title: 'x',
      sections: [{ title: 'a', rows: [{ label: 'R1', instruction: 'ok' }, { label: 'R2' }] }],
    })
    expect(errors(importJson(json))[0]).toEqual({
      path: 'sections[0].rows[1].instruction',
      message: 'Pflichtfeld fehlt.',
    })
  })
  it('meldet falsche Typen, ungültige Werte und falsches Format', () => {
    const e = errors(
      importJson(
        JSON.stringify({
          format: 'etwas-anderes',
          title: 'x',
          tags: 'tier',
          difficulty: 'profi',
          sections: [{ rows: [{ instruction: 'a', repeat: 0, stitchCount: 1.5 }] }],
        }),
      ),
    )
    const byPath = Object.fromEntries(e.map((x) => [x.path, x.message]))
    expect(byPath['format']).toMatch(/Ungültiger Wert/)
    expect(byPath['tags']).toMatch(/Liste/)
    expect(byPath['difficulty']).toMatch(/anfaenger/)
    expect(byPath['sections[0].rows[0].repeat']).toMatch(/mindestens 1/)
    expect(byPath['sections[0].rows[0].stitchCount']).toMatch(/ganze Zahl/)
  })
  it('lehnt Nicht-Objekte ab', () => {
    expect(errors(importJson('[1,2]'))[0].message).toMatch(/JSON-Objekt/)
  })
  it('ist tolerant: Code-Zaun, Text drumherum, null, „Anfänger“, Label-Vergabe, Tags', () => {
    const text =
      'Hier die Anleitung:\n```json\n' +
      JSON.stringify({
        title: ' Mütze ',
        category: null,
        difficulty: 'Anfänger',
        tags: [' Wolle', 'wolle', 'Warm '],
        sections: [
          { title: 'Kopf', rows: [{ instruction: 'a' }, { instruction: 'b', repeat: 1 }] },
        ],
      }) +
      '\n```\nViel Spaß!'
    const d = value(importJson(text))
    expect(d.title).toBe('Mütze')
    expect(d.category).toBeUndefined()
    expect(d.difficulty).toBe('anfaenger')
    expect(d.tags).toEqual(['wolle', 'warm'])
    expect(d.sections[0].rows.map((r) => r.label)).toEqual(['R1', 'R2'])
    expect(d.sections[0].rows[1].repeat).toBeUndefined()
  })
})

describe('parseRowLine', () => {
  it('liest Label, Anweisung, Maschenzahl und Wiederholung', () => {
    expect(parseRowLine('R3–5: 12 fM (12) x3')).toEqual({
      label: 'R3–5',
      instruction: '12 fM',
      stitchCount: 12,
      repeat: 3,
    })
  })
  it('akzeptiert andere Reihenfolge, × und „Maschen“', () => {
    expect(parseRowLine('Runde 2: 6 zun x2 (12 Maschen)')).toMatchObject({
      label: 'Runde 2',
      instruction: '6 zun',
      stitchCount: 12,
      repeat: 2,
    })
    expect(parseRowLine('R1: 5 fM ×4')).toMatchObject({ repeat: 4 })
  })
  it('erkennt fettes Label', () => {
    expect(parseRowLine('**R1:** 6 fM')).toMatchObject({ label: 'R1', instruction: '6 fM' })
    expect(parseRowLine('**R1**: 6 fM')).toMatchObject({ label: 'R1', instruction: '6 fM' })
  })
  it('macht aus Text ohne Label keinen Label', () => {
    expect(parseRowLine('6 fM in Fadenring').label).toBeUndefined()
    expect(parseRowLine('6 fM: dann wenden')).toMatchObject({
      label: undefined,
      instruction: '6 fM: dann wenden',
    })
    expect(parseRowLine('(6 fM, 1 zun) x6')).toMatchObject({
      instruction: '(6 fM, 1 zun)',
      repeat: 6,
    })
  })
})

describe('importMarkdown', () => {
  it('liest die Beispieldatei', () => {
    expect(strip(value(importMarkdown(walMd)))).toEqual(expectedWal)
  })
  it('JSON- und Markdown-Beispiel ergeben dasselbe', () => {
    expect(strip(value(importJson(walJson)))).toEqual(strip(value(importMarkdown(walMd))))
  })
  it('funktioniert ohne Frontmatter mit # Titel, *-Listen und „Runde 1:“', () => {
    const d = value(
      importMarkdown('# Mütze\n\nWarm.\n\n## Kopf\n* Runde 1: 6 fM (6)\n* 12 fM\n\nEin Hinweis.\n'),
    )
    expect(d.title).toBe('Mütze')
    expect(d.description).toBe('Warm.')
    expect(d.sections[0].notes).toBe('Ein Hinweis.')
    expect(d.sections[0].rows.map((r) => r.label)).toEqual(['Runde 1', 'R2'])
    expect(d.sections[0].rows[0].stitchCount).toBe(6)
  })
  it('meldet fehlenden Titel', () => {
    const e = errors(importMarkdown('## Kopf\n- R1: 6 fM'))
    expect(e[0].path).toBe('title')
    expect(e[0].message).toMatch(/Pflichtfeld/)
  })
  it('meldet kaputtes YAML', () => {
    expect(errors(importMarkdown('---\ntitle: [kaputt\n---\ntext'))[0].path).toBe('frontmatter')
  })
  it('meldet falsche Metadaten mit Pfad', () => {
    const e = errors(importMarkdown('---\ntitle: x\ndifficulty: profi\n---\n'))
    expect(e[0].path).toBe('difficulty')
  })
  it('behandelt Listen vor der ersten Überschrift, Folgezeilen, CRLF und Code-Zaun', () => {
    const text =
      '```markdown\r\n---\r\ntitle: Test\r\ntags: a, B\r\n---\r\n- R1: 6 fM\r\n  in Fadenring\r\n```'
    const d = value(importMarkdown(text))
    expect(d.tags).toEqual(['a', 'b'])
    expect(d.sections[0].title).toBe('Anleitung')
    expect(d.sections[0].rows[0].instruction).toBe('6 fM in Fadenring')
  })
  it('akzeptiert Zahlen im Frontmatter als Text', () => {
    expect(value(importMarkdown('---\ntitle: 2024\n---\n')).title).toBe('2024')
  })
})

describe('importAuto', () => {
  it('wählt nach Endung', () => {
    expect(value(importAuto('wal.json', walJson)).title).toBe('Kleiner Wal')
    expect(value(importAuto('wal.MD', walMd)).title).toBe('Kleiner Wal')
    expect(value(importAuto('wal.markdown', walMd)).title).toBe('Kleiner Wal')
  })
  it('wählt bei .txt und ohne Endung nach Inhalt', () => {
    expect(value(importAuto('wal.txt', walJson)).sections).toHaveLength(1)
    expect(value(importAuto('wal.txt', walMd)).sections).toHaveLength(1)
    expect(value(importAuto('einfuegen', `\`\`\`json\n${walJson}\n\`\`\``)).title).toBe(
      'Kleiner Wal',
    )
  })
  it('ignoriert ein BOM am Dateianfang', () => {
    expect(value(importAuto('wal.json', '\uFEFF' + walJson)).title).toBe('Kleiner Wal')
  })
  it('gibt Fehler des gewählten Importers zurück', () => {
    expect(errors(importAuto('x.json', 'kein json'))[0].message).toMatch(/JSON/)
  })
})

describe('Rundreise Export → Import', () => {
  const full = value(importJson(walJson))
  const tricky: PatternDraft = {
    ...full,
    title: 'Wal: Der "Große" – Teil 1',
    category: 'true',
    tags: ['a b', 'x;y'],
    hookSize: '3,5 mm',
    yarn: 'Garn: Baumwolle, 50 g',
    materials: ['Watte #1', 'Augen [8 mm]'],
    gauge: '10 x 10 cm = 20 M',
    abbreviations: { fM: 'feste Masche: kurz', Lm: 'Luftmasche' },
    sections: [
      {
        id: 'x',
        title: 'Kopf (2x)',
        notes: 'Zuerst lesen.\n\nZweiter Absatz.',
        rows: [
          { id: 'r1', label: 'R1', instruction: '6 fM', stitchCount: 6 },
          { id: 'r2', label: 'R2–4', instruction: '(5 fM, 1 zun) x6', stitchCount: 36, repeat: 3 },
        ],
      },
      { id: 'y', title: 'Leer', rows: [] },
    ],
  }
  const minimal = value(importJson('{"title":"Nur Titel"}'))

  for (const [name, pattern] of [
    ['Beispiel', full],
    ['Sonderzeichen', tricky],
    ['Minimal', minimal],
  ] as const) {
    it(`JSON: ${name}`, () => {
      expect(strip(value(importJson(exportJson(pattern))))).toEqual(strip(pattern))
    })
    it(`Markdown: ${name}`, () => {
      expect(strip(value(importMarkdown(exportMarkdown(pattern))))).toEqual(strip(pattern))
    })
  }

  it('exportiert ohne ids, ownerId, progress, source, Bilder', () => {
    const withExtras = {
      ...full,
      ownerId: 'u1',
      coverImageId: 'c',
      progress: { ...full.progress, freeCounter: 7 },
    }
    const json = exportJson(withExtras)
    expect(json).not.toMatch(/ownerId|progress|coverImageId|"id"|source/)
    const md = exportMarkdown(withExtras)
    expect(md).not.toMatch(/ownerId|progress|coverImage/)
    expect(JSON.parse(json)).toMatchObject({ format: 'crochet-pattern', version: 2 })
  })
  it('Markdown-Export hat die erwartete Gestalt', () => {
    expect(exportMarkdown(full)).toBe(
      walMd
        .replace('yarn: Baumwolle, Lauflänge 125 m/50 g', 'yarn: "Baumwolle, Lauflänge 125 m/50 g"')
        .replace('hookSize: 3 mm', 'hookSize: "3 mm"')
        .replace('tags: [tier, meer]', 'tags: [tier, meer]')
        .trimEnd() + '\n',
    )
  })
})

describe('Doku und KI-Prompt', () => {
  it('Doku enthält Beispiele und Prompt unverändert', () => {
    expect(docs).toContain(walJson.trim())
    expect(docs).toContain(walMd.trim())
    expect(docs).toContain(AI_PROMPT_TEMPLATE)
  })
  it('Beispiel-JSON im Prompt ist importierbar', () => {
    const json = AI_PROMPT_TEMPLATE.slice(
      AI_PROMPT_TEMPLATE.indexOf('{\n  "format"'),
      AI_PROMPT_TEMPLATE.indexOf('\n\nRegeln:'),
    )
    const r = importJson(json)
    expect(value(r).title).toBe('Einfacher Pullunder')
    expect(r.ok && r.warnings).toBeFalsy()
  })
  it('setzt den Wunsch ein', () => {
    const p = buildAiPrompt('Amigurumi-Fuchs, 15 cm')
    expect(p).toContain('für: Amigurumi-Fuchs, 15 cm')
    expect(p).not.toContain('{{WUNSCH}}')
    expect(buildAiPrompt('  ')).toContain('[hier den Wunsch eintragen')
  })
})

describe('Abschnitte mit Durchgängen', () => {
  const json = JSON.stringify({
    title: 'Wal',
    sections: [
      { title: 'Arme', repeat: 2, rows: [{ instruction: '6 fM' }] },
      { title: 'Rumpf', repeat: 1, rows: [{ instruction: '8 fM' }] },
    ],
  })

  it('JSON: liest repeat; 1 wird nicht gespeichert', () => {
    const d = value(importJson(json))
    expect(d.sections.map((s) => s.repeat)).toEqual([2, undefined])
    expect(errors(importJson('{"title":"a","sections":[{"repeat":0,"rows":[]}]}'))[0].path).toBe(
      'sections[0].repeat',
    )
  })

  it('JSON und Markdown: Rundreise erhält die Durchgänge', () => {
    const d = value(importJson(json))
    expect(value(importJson(exportJson(d))).sections.map((s) => s.repeat)).toEqual([2, undefined])
    const md = exportMarkdown(d)
    expect(md).toContain('## Arme x2')
    expect(md).toContain('## Rumpf\n')
    const back = value(importMarkdown(md))
    expect(back.sections.map((s) => [s.title, s.repeat])).toEqual([
      ['Arme', 2],
      ['Rumpf', undefined],
    ])
  })

  it('Markdown: „×2“ und Großschreibung gehen, „x1“ und Titel ohne Zahl bleiben wie sie sind', () => {
    const d = value(
      importMarkdown('# T\n\n## Beine ×2\n- a\n\n## Teil X1\n- b\n\n## Version x\n- c\n'),
    )
    expect(d.sections.map((s) => [s.title, s.repeat])).toEqual([
      ['Beine', 2],
      ['Teil X1', undefined],
      ['Version x', undefined],
    ])
  })
})
