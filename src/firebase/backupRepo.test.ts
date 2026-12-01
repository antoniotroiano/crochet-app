import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProgress } from '@/domain/pattern'
import type { BackupPattern } from '@/io/backup'

interface FakeBatch {
  sets: { path: string; data: Record<string, unknown> }[]
  commit: ReturnType<typeof vi.fn>
}
const m = vi.hoisted(() => ({ batches: [] as FakeBatch[] }))

vi.mock('firebase/firestore', async (orig) => {
  const actual = await orig<typeof import('firebase/firestore')>()
  return {
    ...actual,
    collection: (_db: unknown, ...path: string[]) => ({ kind: 'col', path: path.join('/') }),
    doc: (parent: { path?: string } | unknown, ...rest: string[]) => {
      const base = (parent as { path?: string }).path
      const path = rest.length > 0 ? [...(base ? [base] : []), ...rest].join('/') : `${base}/neueId`
      return { kind: 'doc', path, id: path.split('/').pop() }
    },
    writeBatch: () => {
      const batch: FakeBatch = {
        sets: [],
        commit: vi.fn(() => Promise.resolve()),
      }
      m.batches.push(batch)
      return {
        set: (ref: { path: string }, data: Record<string, unknown>) =>
          void batch.sets.push({ path: ref.path, data }),
        commit: batch.commit,
      }
    },
  }
})
vi.mock('./app', () => ({ getDb: () => ({}) }))

import { restoreBackup } from './backupRepo'

const item = (id: string, over: Partial<BackupPattern> = {}): BackupPattern => ({
  id,
  title: `Wal ${id}`,
  tags: [],
  materials: [],
  sections: [],
  source: 'manual',
  progress: { ...emptyProgress(), freeCounter: 4 },
  createdAt: Date.UTC(2026, 0, 2),
  updatedAt: Date.UTC(2026, 5, 3),
  images: [
    {
      id: 'i1',
      data: 'data:image/webp;base64,AA',
      thumb: 'data:image/webp;base64,T',
      width: 1,
      height: 1,
      createdAt: 100,
    },
    {
      id: 'i2',
      data: 'data:image/webp;base64,BB',
      thumb: 'data:image/webp;base64,T',
      width: 1,
      height: 1,
      caption: 'x',
      createdAt: 200,
    },
  ],
  ...over,
})

beforeEach(() => {
  m.batches.length = 0
})

describe('restoreBackup', () => {
  it('legt Anleitung und Fotos mit Original-IDs und Zeitstempeln an', async () => {
    const result = restoreBackup('u1', [item('p1')], new Set(), 'skip')
    await result.committed
    expect(result).toMatchObject({ restored: 1, skipped: 0, images: 2 })
    expect(m.batches).toHaveLength(1)
    const [pattern, img1, img2] = m.batches[0].sets
    expect(pattern.path).toBe('users/u1/patterns/p1')
    expect(pattern.data).toMatchObject({
      ownerId: 'u1',
      title: 'Wal p1',
      progress: { freeCounter: 4 },
    })
    expect(pattern.data).not.toHaveProperty('id')
    expect(pattern.data).not.toHaveProperty('images')
    expect((pattern.data.createdAt as { toMillis: () => number }).toMillis()).toBe(
      Date.UTC(2026, 0, 2),
    )
    expect(img1.path).toBe('users/u1/patterns/p1/images/i1')
    expect(img2.data).toMatchObject({ caption: 'x' })
    expect(img1.data).not.toHaveProperty('caption')
    expect(m.batches[0].commit).toHaveBeenCalledOnce()
  })

  it('überspringt Dubletten im Modus „skip“', () => {
    const result = restoreBackup('u1', [item('p1'), item('p2')], new Set(['p1']), 'skip')
    expect(result).toMatchObject({ restored: 1, skipped: 1 })
    expect(m.batches[0].sets[0].path).toBe('users/u1/patterns/p2')
  })

  it('legt Dubletten im Modus „copy“ mit neuer ID und „(Kopie)“ an', () => {
    const result = restoreBackup('u1', [item('p1')], new Set(['p1']), 'copy')
    expect(result).toMatchObject({ restored: 1, skipped: 0 })
    const [pattern, img] = m.batches[0].sets
    expect(pattern.path).toBe('users/u1/patterns/neueId')
    expect(pattern.data.title).toBe('Wal p1 (Kopie)')
    expect(img.path).toBe('users/u1/patterns/neueId/images/i1')
  })

  it('schneidet Zeitpunkte aus der Zukunft ab', () => {
    const future = Date.now() + 10 * 24 * 60 * 60 * 1000
    restoreBackup('u1', [item('p1', { createdAt: future, updatedAt: future })], new Set(), 'skip')
    const { createdAt } = m.batches[0].sets[0].data as { createdAt: { toMillis: () => number } }
    expect(createdAt.toMillis()).toBeLessThan(Date.now())
  })

  it('teilt sehr große Anleitungen auf mehrere Schreibvorgänge auf', async () => {
    const big = (id: string) => ({
      id,
      data: `data:image/webp;base64,${'a'.repeat(2_500_000)}`,
      thumb: 'data:image/webp;base64,T',
      width: 1,
      height: 1,
      createdAt: 1,
    })
    const result = restoreBackup(
      'u1',
      [item('p1', { images: [big('a'), big('b'), big('c')] })],
      new Set(),
      'skip',
    )
    await result.committed
    expect(m.batches.length).toBeGreaterThan(1)
    expect(m.batches.flatMap((b) => b.sets)).toHaveLength(4)
    m.batches.forEach((b) => expect(b.commit).toHaveBeenCalledOnce())
  })

  it('macht bei leerer Liste nichts', async () => {
    const result = restoreBackup('u1', [], new Set(), 'skip')
    await result.committed
    expect(result).toMatchObject({ restored: 0, skipped: 0, images: 0 })
    expect(m.batches).toHaveLength(0)
  })
})
