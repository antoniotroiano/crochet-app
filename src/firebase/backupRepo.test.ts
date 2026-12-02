import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProgress } from '@/domain/pattern'
import type { BackupPattern } from '@/io/backup'

interface FakeBatch {
  sets: { path: string; data: Record<string, unknown> }[]
  commit: ReturnType<typeof vi.fn>
}
const m = vi.hoisted(() => ({
  batches: [] as FakeBatch[],
  /** Verhalten von `commit()` je Batch (Nummer ab 0), zum Testen von Reihenfolge und Fehlern. */
  nextCommit: (() => Promise.resolve()) as (n: number) => Promise<void>,
}))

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
      const n = m.batches.length
      const batch: FakeBatch = {
        sets: [],
        commit: vi.fn(() => m.nextCommit(n)),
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

import { RestoreError, restoreBackup } from './backupRepo'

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
  m.nextCommit = () => Promise.resolve()
  vi.stubGlobal('navigator', { onLine: true })
})

describe('restoreBackup', () => {
  it('legt Anleitung und Fotos mit Original-IDs und Zeitstempeln an', async () => {
    const result = restoreBackup('u1', [item('p1')], new Set(), 'skip')
    await result.committed
    expect(result).toMatchObject({ restored: 1, skipped: 0, images: 2 })
    expect(m.batches).toHaveLength(1)
    expect(m.batches[0].sets.map((s) => s.path)).toEqual([
      'users/u1/patterns/p1',
      'users/u1/patterns/p1/imageData/i1',
      'users/u1/patterns/p1/images/i1',
      'users/u1/patterns/p1/imageData/i2',
      'users/u1/patterns/p1/images/i2',
    ])
    const [pattern, main1, img1, , img2] = m.batches[0].sets
    expect(main1.data).toEqual({ data: 'data:image/webp;base64,AA' }) // Hauptbild getrennt vom Vorschaubild
    expect(img1.data).not.toHaveProperty('data')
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
    expect(img1.data).toMatchObject({ thumb: 'data:image/webp;base64,T', width: 1 })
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
    const [pattern, main, img] = m.batches[0].sets
    expect(pattern.path).toBe('users/u1/patterns/neueId')
    expect(pattern.data.title).toBe('Wal p1 (Kopie)')
    expect(main.path).toBe('users/u1/patterns/neueId/imageData/i1')
    expect(img.path).toBe('users/u1/patterns/neueId/images/i1')
  })

  it('schneidet Zeitpunkte aus der Zukunft ab', () => {
    const future = Date.now() + 10 * 24 * 60 * 60 * 1000
    restoreBackup('u1', [item('p1', { createdAt: future, updatedAt: future })], new Set(), 'skip')
    const { createdAt } = m.batches[0].sets[0].data as { createdAt: { toMillis: () => number } }
    expect(createdAt.toMillis()).toBeLessThan(Date.now())
  })

  it('lässt 10 Minuten Vorsprung der Geräteuhr zu', () => {
    const nearFuture = Date.now() + 5 * 60_000
    restoreBackup(
      'u1',
      [item('p1', { createdAt: nearFuture, updatedAt: nearFuture })],
      new Set(),
      'skip',
    )
    const { createdAt } = m.batches[0].sets[0].data as { createdAt: { toMillis: () => number } }
    expect(createdAt.toMillis()).toBeLessThanOrEqual(Date.now() - 9 * 60_000)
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
    expect(m.batches.flatMap((b) => b.sets)).toHaveLength(7) // Anleitung + je Foto zwei Dokumente
    m.batches.forEach((b) => expect(b.commit).toHaveBeenCalledOnce())
  })

  const big = (id: string) => ({
    id,
    data: `data:image/webp;base64,${'a'.repeat(2_500_000)}`,
    thumb: 'data:image/webp;base64,T',
    width: 1,
    height: 1,
    createdAt: 1,
  })

  it('committet nacheinander: erst die Anleitung, dann die Foto-Batches, Anleitung für Anleitung', async () => {
    const order: string[] = []
    const gates: (() => void)[] = []
    const origBatch = m.nextCommit
    m.nextCommit = (n: number) =>
      new Promise<void>((resolve) => {
        order.push(`start${n}`)
        gates.push(() => {
          order.push(`end${n}`)
          resolve()
        })
      })
    const result = restoreBackup(
      'u1',
      [item('p1', { images: [big('a'), big('b'), big('c')] }), item('p2', { images: [] })],
      new Set(),
      'skip',
    )
    const done = result.committed
    const total = m.batches.length
    expect(total).toBeGreaterThan(2)
    for (let i = 0; i < total; i++) {
      await vi.waitFor(() => expect(gates).toHaveLength(i + 1))
      expect(order.filter((o) => o.startsWith('start'))).toHaveLength(i + 1) // nur einer läuft
      gates[i]()
    }
    await done
    expect(order).toEqual(Array.from({ length: total }, (_, i) => [`start${i}`, `end${i}`]).flat())
    // Der erste Batch enthält die Anleitung selbst.
    expect(m.batches[0].sets[0].path).toBe('users/u1/patterns/p1')
    m.nextCommit = origBatch
  })

  it('bricht ab und meldet vollständige, teilweise und nicht wiederhergestellte Anleitungen', async () => {
    // Batches: p1 (1), p2 (Anleitung + 2 Foto-Batches), p3 (1). Der zweite Foto-Batch von p2 scheitert.
    m.nextCommit = (n: number) => (n === 2 ? Promise.reject(new Error('boom')) : Promise.resolve())
    const result = restoreBackup(
      'u1',
      [
        item('p1', { title: 'Eins', images: [] }),
        item('p2', { title: 'Zwei', images: [big('a'), big('b'), big('c')] }),
        item('p3', { title: 'Drei', images: [] }),
      ],
      new Set(),
      'skip',
    )
    const err = await result.committed.catch((e: unknown) => e)
    expect(err).toBeInstanceOf(RestoreError)
    expect(err).toMatchObject({
      completed: ['Eins'],
      withoutAllPhotos: ['Zwei'],
      notRestored: ['Drei'],
    })
    expect((err as Error).message).toContain('Ohne alle Fotos: Zwei')
    expect(m.batches[3].commit).not.toHaveBeenCalled()
  })

  it('meldet bei Fehler im Anleitungs-Batch diese und alle folgenden als nicht wiederhergestellt', async () => {
    m.nextCommit = (n: number) => (n === 1 ? Promise.reject(new Error('boom')) : Promise.resolve())
    const result = restoreBackup(
      'u1',
      [item('p1', { title: 'Eins', images: [] }), item('p2', { title: 'Zwei', images: [] })],
      new Set(),
      'skip',
    )
    await expect(result.committed).rejects.toMatchObject({
      completed: ['Eins'],
      withoutAllPhotos: [],
      notRestored: ['Zwei'],
    })
  })

  it('macht bei leerer Liste nichts', async () => {
    const result = restoreBackup('u1', [], new Set(), 'skip')
    await result.committed
    expect(result).toMatchObject({ restored: 0, skipped: 0, images: 0 })
    expect(m.batches).toHaveLength(0)
  })
})
