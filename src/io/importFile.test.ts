import { describe, expect, it } from 'vitest'
import { exportCollection } from './exportCollection'
import { importFile } from './importFile'
import walJson from './__fixtures__/wal.json?raw'
import walMd from './__fixtures__/wal.md?raw'

function drafts() {
  const items = importFile('wal.json', walJson)
  const first = items[0].result
  if (!first.ok) throw new Error('Fixture ungültig')
  return first.value
}

describe('importFile', () => {
  it('liest Einzeldateien wie importAuto', () => {
    const json = importFile('wal.json', walJson)
    const md = importFile('wal.md', walMd)
    expect(json).toHaveLength(1)
    expect(md).toHaveLength(1)
    expect(json[0].label).toBeUndefined()
    expect(json[0].result.ok && json[0].result.value.title).toBe('Kleiner Wal')
  })

  it('Rundreise der Sammlung: Export → Import ergibt dieselben Anleitungen', () => {
    const wal = drafts()
    const fuchs = { ...wal, title: 'Fuchs', tags: ['tier'] }
    const text = exportCollection([wal, fuchs])
    expect(JSON.parse(text)).toMatchObject({ format: 'crochet-pattern-collection', version: 1 })
    const items = importFile('alle.json', text)
    expect(items.map((i) => i.label)).toEqual(['Eintrag 1', 'Eintrag 2'])
    const titles = items.map((i) => (i.result.ok ? i.result.value.title : null))
    expect(titles).toEqual(['Kleiner Wal', 'Fuchs'])
    const again = items[1].result
    expect(again.ok && again.value.sections.map((s) => s.rows.map((r) => r.instruction))).toEqual(
      fuchs.sections.map((s) => s.rows.map((r) => r.instruction)),
    )
    expect(again.ok && again.value.tags).toEqual(['tier'])
  })

  it('erkennt Sammlungen auch ohne passende Endung und im Code-Zaun', () => {
    const text = '```json\n' + exportCollection([drafts()]) + '```'
    expect(importFile('einfuegen', text)).toHaveLength(1)
  })

  it('ungültige Einträge stören die anderen nicht und nennen den Pfad', () => {
    const data = {
      format: 'crochet-pattern-collection',
      version: 1,
      patterns: [{ title: 'Ok', sections: [] }, { description: 'ohne Titel' }],
    }
    const items = importFile('x.json', JSON.stringify(data))
    expect(items[0].result.ok).toBe(true)
    const bad = items[1].result
    expect(bad.ok).toBe(false)
    if (!bad.ok) expect(bad.error[0].path).toMatch(/^patterns\[1\]\.title/)
  })

  it('meldet kaputte Sammlungen verständlich', () => {
    const wrongVersion = importFile(
      'x.json',
      '{"format":"crochet-pattern-collection","version":2,"patterns":[]}',
    )
    const notList = importFile('x.json', '{"format":"crochet-pattern-collection","patterns":5}')
    const empty = importFile('x.json', '{"format":"crochet-pattern-collection","patterns":[]}')
    for (const [items, text] of [
      [wrongVersion, /version/i],
      [notList, /Liste/],
      [empty, /keine/],
    ] as const) {
      const r = items[0].result
      expect(r.ok).toBe(false)
      if (!r.ok) expect(r.error[0].message).toMatch(text)
    }
  })
})
