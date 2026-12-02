import { beforeEach, describe, expect, it, vi } from 'vitest'
import { emptyProgress, type PatternDraft } from '@/domain/pattern'

const m = vi.hoisted(() => ({
  setDoc: vi.fn(),
  updateDoc: vi.fn(),
  deleteDoc: vi.fn(),
  getDocs: vi.fn(),
  batchDelete: vi.fn(),
  batchCommit: vi.fn(),
  onSnapshot: vi.fn(),
}))

vi.mock('firebase/firestore', async (orig) => {
  const actual = await orig<typeof import('firebase/firestore')>()
  return {
    ...actual,
    collection: (_db: unknown, ...path: string[]) => ({ kind: 'col', path: path.join('/') }),
    doc: (parent: { path?: string } | unknown, ...rest: string[]) => {
      const base = (parent as { path?: string }).path
      const path =
        rest.length > 0 ? [...(base ? [base] : []), ...rest].join('/') : `${base}/auto123`
      return { kind: 'doc', path, id: path.split('/').pop() }
    },
    query: (col: unknown) => col,
    orderBy: () => ({}),
    setDoc: m.setDoc,
    updateDoc: m.updateDoc,
    deleteDoc: m.deleteDoc,
    getDocs: m.getDocs,
    onSnapshot: m.onSnapshot,
    writeBatch: () => ({ delete: m.batchDelete, commit: m.batchCommit }),
  }
})
vi.mock('./app', () => ({ getDb: () => ({}) }))

import {
  createPattern,
  deletePattern,
  firestoreErrorMessage,
  restorePattern,
  trashPattern,
  subscribePattern,
  subscribePatterns,
  updatePattern,
  updateProgress,
} from './patternsRepo'

const draft: PatternDraft = {
  title: ' Wal ',
  tags: [],
  materials: [],
  sections: [],
  source: 'manual',
  progress: emptyProgress(),
}

beforeEach(() => {
  vi.clearAllMocks()
  m.setDoc.mockResolvedValue(undefined)
  m.updateDoc.mockResolvedValue(undefined)
  m.deleteDoc.mockResolvedValue(undefined)
  m.batchCommit.mockResolvedValue(undefined)
})

describe('createPattern', () => {
  it('gibt die ID sofort zurück und schreibt unter users/{uid}/patterns', async () => {
    const { id, committed } = createPattern('u1', draft)
    expect(id).toBe('auto123')
    await committed
    const [ref, data] = m.setDoc.mock.calls[0]
    expect(ref.path).toBe('users/u1/patterns/auto123')
    expect(data).toMatchObject({ title: 'Wal', ownerId: 'u1' })
  })
  it('wirft bei ungültigem Entwurf, ohne zu schreiben', () => {
    expect(() => createPattern('u1', { ...draft, title: '  ' })).toThrow()
    expect(m.setDoc).not.toHaveBeenCalled()
  })
})

describe('updatePattern / updateProgress', () => {
  it('updatePattern setzt updatedAt', async () => {
    await updatePattern('u1', 'p1', { title: 'Neu' })
    const [ref, data] = m.updateDoc.mock.calls[0]
    expect(ref.path).toBe('users/u1/patterns/p1')
    expect(data.title).toBe('Neu')
    expect(data.updatedAt).toBeDefined()
  })
  it('updateProgress schreibt nur progress und updatedAt, ohne undefined', async () => {
    await updateProgress('u1', 'p1', { ...emptyProgress(), rowId: undefined, freeCounter: 3 })
    const [, data] = m.updateDoc.mock.calls[0]
    expect(Object.keys(data).sort()).toEqual(['progress', 'updatedAt'])
    expect(data.progress).not.toHaveProperty('rowId')
    expect(data.progress.freeCounter).toBe(3)
  })
})

describe('trashPattern / restorePattern', () => {
  const method = (v: unknown) => (v as { _methodName: string })._methodName

  it('trashPattern setzt deletedAt und updatedAt per Serverzeit', async () => {
    await trashPattern('u1', 'p1')
    const [ref, data] = m.updateDoc.mock.calls[0]
    expect(ref.path).toBe('users/u1/patterns/p1')
    expect(Object.keys(data).sort()).toEqual(['deletedAt', 'updatedAt'])
    expect(method(data.deletedAt)).toBe('serverTimestamp')
    expect(method(data.updatedAt)).toBe('serverTimestamp')
    expect(m.batchCommit).not.toHaveBeenCalled() // nichts wird gelöscht
  })

  it('restorePattern entfernt deletedAt', async () => {
    await restorePattern('u1', 'p1')
    const [ref, data] = m.updateDoc.mock.calls[0]
    expect(ref.path).toBe('users/u1/patterns/p1')
    expect(method(data.deletedAt)).toBe('deleteField')
    expect(method(data.updatedAt)).toBe('serverTimestamp')
  })
})

describe('deletePattern', () => {
  it('listet nur images und bildet die imageData-Referenzen aus denselben IDs, in einem Batch', async () => {
    const meta1 = { path: 'users/u1/patterns/p1/images/i1', id: 'i1' }
    const meta2 = { path: 'users/u1/patterns/p1/images/i2', id: 'i2' }
    m.getDocs.mockResolvedValue({
      docs: [
        { ref: meta1, id: 'i1' },
        { ref: meta2, id: 'i2' },
      ],
    })
    await deletePattern('u1', 'p1')
    expect(m.getDocs).toHaveBeenCalledTimes(1) // kein Lesen von imageData
    expect(m.getDocs.mock.calls[0][0].path).toBe('users/u1/patterns/p1/images')
    expect(m.batchDelete.mock.calls.map((c) => c[0].path ?? c[0])).toEqual([
      'users/u1/patterns/p1/images/i1',
      'users/u1/patterns/p1/imageData/i1',
      'users/u1/patterns/p1/images/i2',
      'users/u1/patterns/p1/imageData/i2',
      'users/u1/patterns/p1',
    ])
    expect(m.batchCommit).toHaveBeenCalledTimes(1)
    expect(m.deleteDoc).not.toHaveBeenCalled()
  })
  it('löscht die Anleitung auch ohne Bilder', async () => {
    m.getDocs.mockResolvedValue({ empty: true, docs: [] })
    await deletePattern('u1', 'p1')
    expect(m.batchDelete).toHaveBeenCalledTimes(1)
    expect(m.batchDelete.mock.calls[0][0].path).toBe('users/u1/patterns/p1')
    expect(m.batchCommit).toHaveBeenCalledTimes(1)
  })
  it('wirft, wenn das Auflisten der Fotos scheitert, und löscht dann nichts', async () => {
    m.getDocs.mockRejectedValue(new Error('offline'))
    await expect(deletePattern('u1', 'p2')).rejects.toThrow('offline')
    expect(m.batchDelete).not.toHaveBeenCalled()
    expect(m.batchCommit).not.toHaveBeenCalled()
  })
})

describe('Abos', () => {
  const stored = {
    ...draft,
    title: 'Wal',
    ownerId: 'u1',
    createdAt: { toMillis: () => 1 },
    updatedAt: { toMillis: () => 2 },
  }
  const docSnap = (id: string, data: unknown) => ({ id, data: () => data })

  it('subscribePatterns überspringt ungültige Dokumente und loggt sie', () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {})
    m.onSnapshot.mockImplementation((_q, next) => {
      next({ docs: [docSnap('a', stored), docSnap('b', { title: 5 })] })
      return () => {}
    })
    const onNext = vi.fn()
    subscribePatterns('u1', onNext, vi.fn())
    expect(onNext).toHaveBeenCalledOnce()
    expect(onNext.mock.calls[0][0].map((p: { id: string }) => p.id)).toEqual(['a'])
    expect(err).toHaveBeenCalledOnce()
  })
  it('subscribePatterns meldet Fehler auf Deutsch', () => {
    m.onSnapshot.mockImplementation((_q, _next, error) => {
      error({ code: 'permission-denied' })
      return () => {}
    })
    const onError = vi.fn()
    subscribePatterns('u1', vi.fn(), onError)
    expect(onError.mock.calls[0][0]).toMatch(/Keine Berechtigung/)
  })
  it('subscribePattern: nicht vorhanden → null, vorhanden → Pattern', () => {
    const onNext = vi.fn()
    m.onSnapshot.mockImplementation((_ref, next) => {
      next({ exists: () => false })
      next({ exists: () => true, id: 'a', data: () => stored })
      return () => {}
    })
    subscribePattern('u1', 'a', onNext, vi.fn())
    expect(onNext.mock.calls[0][0]).toBeNull()
    expect(onNext.mock.calls[1][0]).toMatchObject({ id: 'a', title: 'Wal' })
  })
})

describe('firestoreErrorMessage', () => {
  it('übersetzt bekannte Codes', () => {
    expect(firestoreErrorMessage({ code: 'unavailable' })).toMatch(/Verbindung/)
    expect(firestoreErrorMessage({ code: 'resource-exhausted' })).toMatch(/Tageskontingent/)
    expect(firestoreErrorMessage({ code: 'not-found' })).toBe('Diese Anleitung gibt es nicht mehr.')
    expect(firestoreErrorMessage({ code: 'invalid-argument' })).toBe(
      'Die Daten sind zu groß oder ungültig.',
    )
    expect(firestoreErrorMessage({ code: 'xyz' })).toMatch(/xyz/)
    expect(firestoreErrorMessage(null)).toMatch(/Fehler/)
  })
})
