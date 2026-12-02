import { describe, expect, it } from 'vitest'
import type { FullImage } from '@/domain/image'
import { emptyProgress, type Pattern } from '@/domain/pattern'
import { BACKUP_FORMAT, exportBackup, parseBackup, type BackupPattern } from './backup'

const progress = {
  ...emptyProgress(),
  sectionId: 's1',
  rowId: 'b',
  doneRowIds: ['a'],
  repeatDone: 1,
  freeCounter: 7,
  status: 'in_arbeit' as const,
}

const pattern: Pattern = {
  id: 'p1',
  ownerId: 'alice',
  title: 'Kleiner Wal',
  description: 'Ein Wal',
  tags: ['tier'],
  materials: ['Füllwatte'],
  abbreviations: { fM: 'feste Masche' },
  sections: [
    {
      id: 's1',
      title: 'Körper',
      rows: [
        { id: 'a', label: 'R1', instruction: '6 fM', stitchCount: 6 },
        { id: 'b', label: 'R2', instruction: '12 fM', repeat: 3 },
      ],
    },
  ],
  coverImageId: 'i1',
  coverThumb: 'data:image/webp;base64,TT',
  source: 'import',
  progress,
  createdAt: Date.UTC(2026, 0, 2),
  updatedAt: Date.UTC(2026, 5, 3),
}

const image = (id: string, createdAt: number, over: Partial<FullImage> = {}): FullImage => ({
  id,
  data: 'data:image/webp;base64,AAAA',
  thumb: 'data:image/webp;base64,TT',
  width: 1280,
  height: 960,
  createdAt,
  ...over,
})

const images = { p1: [image('i1', 100, { caption: 'Fertig' }), image('i2', 200)] }

function items(text: string) {
  const parsed = parseBackup(text)
  if (!parsed?.ok) throw new Error('kein gültiges Backup')
  return parsed.value.items
}
const first = (text: string): BackupPattern => {
  const r = items(text)[0].result
  if (!r.ok) throw new Error(JSON.stringify(r.error))
  return r.value
}

describe('exportBackup', () => {
  it('schreibt Format, Version, Zeitpunkt, Fortschritt, Fotos und Zeitstempel – ohne ownerId', () => {
    const data = JSON.parse(exportBackup([pattern], images, new Date('2026-12-01T10:00:00Z')))
    expect(data).toMatchObject({
      format: BACKUP_FORMAT,
      version: 1,
      exportedAt: '2026-12-01T10:00:00.000Z',
    })
    const [p] = data.patterns
    expect(p.ownerId).toBeUndefined()
    expect(p.progress).toEqual(progress)
    expect(p.createdAt).toBe(pattern.createdAt)
    expect(p.images.map((i: { id: string }) => i.id)).toEqual(['i1', 'i2'])
  })

  it('lässt den Papierkorb-Zeitpunkt weg und kommt mit Anleitungen ohne Fotos klar', () => {
    const data = JSON.parse(exportBackup([{ ...pattern, deletedAt: 5 }], {}))
    expect(data.patterns[0].deletedAt).toBeUndefined()
    expect(data.patterns[0].images).toEqual([])
  })
})

describe('parseBackup', () => {
  it('gibt Export → Import denselben Stand zurück (Fortschritt, Fotos, Zeitstempel, ID)', () => {
    const restored = first(exportBackup([pattern], images))
    const { ownerId: _o, ...expected } = pattern
    void _o
    expect(restored).toEqual({
      ...expected,
      images: images.p1.map((i) => ({ ...i })),
    })
  })

  it('ist für alles andere undefined (Anleitungsdatei, Markdown, kaputtes JSON)', () => {
    expect(parseBackup('{"title":"Wal"}')).toBeUndefined()
    expect(parseBackup('{"format":"crochet-pattern-collection","patterns":[]}')).toBeUndefined()
    expect(parseBackup('# Wal\n\n- R1: 6 fM')).toBeUndefined()
    expect(parseBackup('{kaputt')).toBeUndefined()
  })

  it('lehnt falsche Version und falsche Struktur ab', () => {
    const wrongVersion = parseBackup('{"format":"crochet-backup","version":2,"patterns":[]}')
    expect(wrongVersion?.ok).toBe(false)
    const noList = parseBackup('{"format":"crochet-backup","version":1,"patterns":"x"}')
    expect(noList?.ok === false && noList.error[0].path).toBe('patterns')
  })

  it('meldet ungültige Einträge je Eintrag, ohne die anderen zu stören', () => {
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      patterns: [
        { ...pattern, images: [] },
        { ...pattern, id: 'p2', title: '', images: [] },
        'kaputt',
      ],
    })
    const list = items(text)
    expect(list.map((i) => i.result.ok)).toEqual([true, false, false])
    const bad = list[1].result
    expect(!bad.ok && bad.error.some((e) => e.path === 'patterns[1].title')).toBe(true)
    expect(list[2].label).toBe('Eintrag 3')
  })

  it('lehnt unsichere und doppelte IDs ab', () => {
    const wrap = (patterns: unknown[]) =>
      items(JSON.stringify({ format: BACKUP_FORMAT, version: 1, patterns }))
    const bad = wrap([
      { ...pattern, id: 'a/b', images: [] },
      { ...pattern, id: '__x__!', images: [] },
      { ...pattern, id: 'x'.repeat(65), images: [] },
      { ...pattern, id: 'ok_1-A', images: [image('i/1', 1)] },
    ])
    bad.forEach((i) => expect(i.result.ok).toBe(false))
    const err = bad[0].result
    expect(!err.ok && err.error.some((e) => e.path === 'patterns[0].id')).toBe(true)
    const photo = bad[3].result
    expect(!photo.ok && photo.error.some((e) => e.path === 'patterns[3].images[0].id')).toBe(true)

    const dup = wrap([
      { ...pattern, id: 'p1', images: [] },
      { ...pattern, id: 'p1', title: 'Zweite', images: [] },
    ])
    expect(dup.map((i) => i.result.ok)).toEqual([true, false])
    const second = dup[1].result
    expect(!second.ok && second.error[0].path).toBe('patterns[1].id')

    const dupPhoto = wrap([{ ...pattern, images: [image('i1', 1), image('i1', 2)] }])
    const dp = dupPhoto[0].result
    expect(!dp.ok && dp.error.some((e) => e.path.includes('images[1].id'))).toBe(true)
  })

  it('prüft Fotos: nur Bilder, höchstens 10, Größe', () => {
    const run = (imgs: unknown[]) =>
      items(
        JSON.stringify({
          format: BACKUP_FORMAT,
          version: 1,
          patterns: [{ ...pattern, images: imgs }],
        }),
      )[0].result.ok
    expect(run([image('i1', 1)])).toBe(true)
    expect(run([image('i1', 1, { data: 'http://evil/x.png' })])).toBe(false)
    expect(run(Array.from({ length: 11 }, (_, i) => image(`i${i}`, i)))).toBe(false)
    expect(run([image('i1', 1, { data: `data:image/webp;base64,${'a'.repeat(900_000)}` })])).toBe(
      false,
    )
  })

  it('entfernt ein Titelbild ohne Foto und bereinigt veralteten Fortschritt', () => {
    const text = JSON.stringify({
      format: BACKUP_FORMAT,
      version: 1,
      patterns: [
        {
          ...pattern,
          images: [],
          progress: { ...progress, doneRowIds: ['a', 'weg'] },
        },
      ],
    })
    const restored = first(text)
    expect(restored.coverImageId).toBeUndefined()
    expect(restored.coverThumb).toBeUndefined()
    expect(restored.progress.doneRowIds).toEqual(['a'])
  })

  it('nimmt Codeblock und BOM hin und liest exportedAt', () => {
    const text = '﻿' + exportBackup([pattern], images, new Date('2026-12-01T10:00:00Z'))
    const parsed = parseBackup(text)
    expect(parsed?.ok && parsed.value.exportedAt).toBe('2026-12-01T10:00:00.000Z')
  })
})
