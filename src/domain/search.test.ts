import { describe, expect, it } from 'vitest'
import { collectTags, filterPatterns, normalizeText, sortPatterns } from './search'
import type { ProgressStatus } from './pattern'

function make(
  title: string,
  extra: Partial<{
    description: string
    category: string
    yarn: string
    tags: string[]
    status: ProgressStatus
    updatedAt: number
  }> = {},
) {
  return {
    title,
    description: extra.description,
    category: extra.category,
    yarn: extra.yarn,
    tags: extra.tags ?? [],
    updatedAt: extra.updatedAt ?? 0,
    progress: { status: extra.status ?? ('offen' as ProgressStatus) },
  }
}

const wal = make('Kleiner Wal', {
  tags: ['tier', 'meer'],
  category: 'Amigurumi',
  yarn: 'Baumwolle',
  updatedAt: 1,
})
const decke = make('Babydecke', {
  description: 'Weiche Häkeldecke',
  tags: ['decke'],
  status: 'in_arbeit',
  updatedAt: 3,
})
const fuchs = make('Fuchs', { tags: ['tier'], status: 'fertig', updatedAt: 2 })
const all = [wal, decke, fuchs]

describe('normalizeText', () => {
  it('entfernt Akzente und Großschreibung', () => {
    expect(normalizeText('  Häkeln É ')).toBe('hakeln e')
  })
})

describe('filterPatterns', () => {
  it('ohne Filter alles', () => {
    expect(filterPatterns(all, '')).toHaveLength(3)
  })
  it('sucht in Titel, Beschreibung, Tags, Kategorie und Garn', () => {
    expect(filterPatterns(all, 'wal')).toEqual([wal])
    expect(filterPatterns(all, 'hakeldecke')).toEqual([decke])
    expect(filterPatterns(all, 'MEER')).toEqual([wal])
    expect(filterPatterns(all, 'amigurumi')).toEqual([wal])
    expect(filterPatterns(all, 'baumwolle')).toEqual([wal])
  })
  it('alle Suchwörter müssen passen', () => {
    expect(filterPatterns(all, 'kleiner meer')).toEqual([wal])
    expect(filterPatterns(all, 'kleiner fuchs')).toEqual([])
  })
  it('Tags: Mehrfachauswahl = UND', () => {
    expect(filterPatterns(all, '', ['tier'])).toEqual([wal, fuchs])
    expect(filterPatterns(all, '', ['tier', 'meer'])).toEqual([wal])
    expect(filterPatterns(all, '', ['tier', 'decke'])).toEqual([])
  })
  it('Status', () => {
    expect(filterPatterns(all, '', [], 'fertig')).toEqual([fuchs])
    expect(filterPatterns(all, 'tier', ['tier'], 'offen')).toEqual([wal])
  })
})

describe('sortPatterns', () => {
  it('zuletzt geändert zuerst', () => {
    expect(sortPatterns(all, 'updated')).toEqual([decke, fuchs, wal])
  })
  it('nach Titel, ohne das Original zu ändern', () => {
    expect(sortPatterns(all, 'title')).toEqual([decke, fuchs, wal])
    expect(all[0]).toBe(wal)
  })
})

describe('collectTags', () => {
  it('sortiert und ohne Duplikate', () => {
    expect(collectTags(all)).toEqual(['decke', 'meer', 'tier'])
  })
})
