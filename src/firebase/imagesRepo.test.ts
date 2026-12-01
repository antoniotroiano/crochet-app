import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  set: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  commit: vi.fn(),
  onSnapshot: vi.fn(),
}))

vi.mock('firebase/firestore', async (orig) => {
  const actual = await orig<typeof import('firebase/firestore')>()
  return {
    ...actual,
    collection: (_db: unknown, ...path: string[]) => ({ kind: 'col', path: path.join('/') }),
    doc: (_db: unknown, ...path: string[]) => ({ kind: 'doc', path: path.join('/') }),
    query: (col: unknown) => col,
    orderBy: () => ({}),
    onSnapshot: m.onSnapshot,
    writeBatch: () => ({ set: m.set, update: m.update, delete: m.del, commit: m.commit }),
  }
})
vi.mock('./app', () => ({ getDb: () => ({}) }))

import { addImage, deleteImage, setCoverImage, subscribeImages } from './imagesRepo'

const image = {
  data: 'data:image/webp;base64,AAAA',
  thumb: 'data:image/webp;base64,BB',
  width: 10,
  height: 5,
}

beforeEach(() => {
  vi.clearAllMocks()
  m.commit.mockResolvedValue(undefined)
})

describe('addImage', () => {
  it('schreibt das Foto und setzt beim ersten Foto das Titelbild im selben Batch', async () => {
    const { id, committed } = addImage('u1', 'p1', image, { imageCount: 0, hasCover: false })
    await committed
    const [ref, data] = m.set.mock.calls[0]
    expect(ref.path).toBe(`users/u1/patterns/p1/images/${id}`)
    expect(data).toMatchObject({ data: image.data, thumb: image.thumb, width: 10, height: 5 })
    const [pref, pdata] = m.update.mock.calls[0]
    expect(pref.path).toBe('users/u1/patterns/p1')
    expect(pdata).toMatchObject({ coverImageId: id, coverThumb: image.thumb })
    expect(m.commit).toHaveBeenCalledOnce()
  })
  it('lässt ein vorhandenes Titelbild unverändert', async () => {
    await addImage('u1', 'p1', image, { imageCount: 2, hasCover: true }).committed
    expect(m.update).not.toHaveBeenCalled()
  })
  it('lehnt das elfte Foto und zu große Bilder ab, ohne zu schreiben', () => {
    expect(() => addImage('u1', 'p1', image, { imageCount: 10, hasCover: true })).toThrow(
      /10 Fotos/,
    )
    const big = { ...image, data: 'a'.repeat(900_000) }
    expect(() => addImage('u1', 'p1', big, { imageCount: 0, hasCover: true })).toThrow(/zu groß/)
    expect(m.commit).not.toHaveBeenCalled()
  })
})

describe('deleteImage / setCoverImage', () => {
  it('löscht ein normales Foto', async () => {
    await deleteImage('u1', 'p1', 'i1', false)
    expect(m.del.mock.calls[0][0].path).toBe('users/u1/patterns/p1/images/i1')
    expect(m.update).not.toHaveBeenCalled()
  })
  it('entfernt beim Löschen des Titelbildes auch das Titelbild der Anleitung', async () => {
    await deleteImage('u1', 'p1', 'i1', true)
    const data = m.update.mock.calls[0][1]
    expect(Object.keys(data)).toEqual(
      expect.arrayContaining(['coverImageId', 'coverThumb', 'updatedAt']),
    )
    expect(data.coverImageId).not.toBe('i1')
  })
  it('setzt das Titelbild', async () => {
    await setCoverImage('u1', 'p1', { id: 'i2', thumb: 't' })
    expect(m.update.mock.calls[0][1]).toMatchObject({ coverImageId: 'i2', coverThumb: 't' })
  })
})

describe('subscribeImages', () => {
  it('liest Fotos und überspringt ungültige', () => {
    const onNext = vi.fn()
    m.onSnapshot.mockImplementation((_q: unknown, next: (s: unknown) => void) => {
      const doc = (id: string, x: Record<string, unknown>) => ({ id, data: () => x })
      next({ docs: [doc('a', { ...image, createdAt: 5 }), doc('b', { data: 1 })] })
      return () => {}
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    subscribeImages('u1', 'p1', onNext, vi.fn())
    expect(onNext).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a', createdAt: 5, width: 10 }),
    ])
  })
})
