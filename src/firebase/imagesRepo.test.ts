import { beforeEach, describe, expect, it, vi } from 'vitest'

const m = vi.hoisted(() => ({
  set: vi.fn(),
  update: vi.fn(),
  del: vi.fn(),
  commit: vi.fn(),
  onSnapshot: vi.fn(),
  getDocs: vi.fn(),
  getDoc: vi.fn(),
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
    getDocs: m.getDocs,
    getDoc: m.getDoc,
    writeBatch: () => ({ set: m.set, update: m.update, delete: m.del, commit: m.commit }),
  }
})
vi.mock('./app', () => ({ getDb: () => ({}) }))

import {
  addImage,
  deleteImage,
  fetchImageData,
  fetchImages,
  migrateLegacyImages,
  setCoverImage,
  subscribeImages,
} from './imagesRepo'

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
    // Zwei Dokumente: Metadaten mit Vorschaubild (Galerie) und Hauptbild getrennt
    expect(m.set).toHaveBeenCalledTimes(2)
    const [ref, data] = m.set.mock.calls[0]
    expect(ref.path).toBe(`users/u1/patterns/p1/images/${id}`)
    expect(data).toMatchObject({ thumb: image.thumb, width: 10, height: 5 })
    expect(data).not.toHaveProperty('data')
    const [dataRef, mainData] = m.set.mock.calls[1]
    expect(dataRef.path).toBe(`users/u1/patterns/p1/imageData/${id}`)
    expect(mainData).toEqual({ data: image.data })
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
    expect(m.del.mock.calls.map((c) => c[0].path)).toEqual([
      'users/u1/patterns/p1/images/i1',
      'users/u1/patterns/p1/imageData/i1',
    ])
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
      next({
        docs: [
          doc('a', { thumb: image.thumb, width: 10, height: 5, createdAt: 5 }),
          doc('b', { data: 1 }),
        ],
      })
      return () => {}
    })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    subscribeImages('u1', 'p1', onNext, vi.fn())
    expect(onNext).toHaveBeenCalledWith([
      expect.objectContaining({ id: 'a', createdAt: 5, width: 10 }),
    ])
  })
})

describe('subscribeImages: Hauptbild', () => {
  it('liefert ohne Hauptbild kein `data`; alte Fotos tragen es noch im Dokument', () => {
    const onNext = vi.fn()
    m.onSnapshot.mockImplementation((_q: unknown, next: (s: unknown) => void) => {
      const doc = (id: string, x: Record<string, unknown>) => ({ id, data: () => x })
      next({
        docs: [
          doc('neu', { thumb: 't1', width: 1, height: 1, createdAt: 1 }),
          doc('alt', {
            thumb: 't2',
            data: 'data:image/webp;base64,OLD',
            width: 1,
            height: 1,
            createdAt: 2,
          }),
        ],
      })
      return () => {}
    })
    subscribeImages('u1', 'p1', onNext, vi.fn())
    const [list] = onNext.mock.calls[0]
    expect(list[0].data).toBeUndefined()
    expect(list[1].data).toBe('data:image/webp;base64,OLD')
  })
})

describe('fetchImageData', () => {
  it('lädt das Hauptbild aus imageData/{id}', async () => {
    m.getDoc.mockResolvedValue({
      exists: () => true,
      data: () => ({ data: 'data:image/webp;base64,AAAA' }),
    })
    await expect(fetchImageData('u1', 'p1', 'i1')).resolves.toBe('data:image/webp;base64,AAAA')
    expect(m.getDoc.mock.calls[0][0].path).toBe('users/u1/patterns/p1/imageData/i1')
  })
  it('liefert null, wenn es kein Hauptbild gibt oder es ungültig ist', async () => {
    m.getDoc.mockResolvedValueOnce({ exists: () => false, data: () => undefined })
    await expect(fetchImageData('u1', 'p1', 'i1')).resolves.toBeNull()
    m.getDoc.mockResolvedValueOnce({ exists: () => true, data: () => ({ data: 5 }) })
    await expect(fetchImageData('u1', 'p1', 'i1')).resolves.toBeNull()
  })
})

describe('fetchImages (Backup)', () => {
  const meta = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    data: () => ({ thumb: `t-${id}`, width: 1, height: 1, createdAt: 1, ...extra }),
  })
  it('fügt Metadaten und Hauptbild zusammen, auch bei alten Fotos', async () => {
    m.getDocs.mockImplementation((col: { path: string }) =>
      Promise.resolve({
        docs: col.path.endsWith('/images')
          ? [meta('neu'), meta('alt', { data: 'data:image/webp;base64,OLD' })]
          : [{ id: 'neu', data: () => ({ data: 'data:image/webp;base64,NEW' }) }],
      }),
    )
    const images = await fetchImages('u1', 'p1')
    expect(images.map((i) => [i.id, i.data])).toEqual([
      ['neu', 'data:image/webp;base64,NEW'],
      ['alt', 'data:image/webp;base64,OLD'],
    ])
  })
  it('überspringt Fotos ohne Hauptbild', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    m.getDocs.mockImplementation((col: { path: string }) =>
      Promise.resolve({ docs: col.path.endsWith('/images') ? [meta('leer')] : [] }),
    )
    await expect(fetchImages('u1', 'p1')).resolves.toEqual([])
  })
})

describe('migrateLegacyImages', () => {
  it('zieht jedes alte Foto atomar um: Hauptbild nach imageData, `data` aus images entfernt', async () => {
    const legacy = ['a', 'b'].map((id) => ({
      id,
      thumb: 't',
      width: 1,
      height: 1,
      createdAt: 1,
      data: `data:image/webp;base64,${id}`,
    }))
    await migrateLegacyImages('u1', 'p1', legacy)
    expect(m.commit).toHaveBeenCalledTimes(2)
    expect(m.set.mock.calls.map((c) => [c[0].path, c[1]])).toEqual([
      ['users/u1/patterns/p1/imageData/a', { data: 'data:image/webp;base64,a' }],
      ['users/u1/patterns/p1/imageData/b', { data: 'data:image/webp;base64,b' }],
    ])
    expect(m.update.mock.calls.map((c) => c[0].path)).toEqual([
      'users/u1/patterns/p1/images/a',
      'users/u1/patterns/p1/images/b',
    ])
    expect((m.update.mock.calls[0][1].data as { _methodName: string })._methodName).toBe(
      'deleteField',
    )
  })
  it('meldet einen Fehler weiter', async () => {
    m.commit.mockRejectedValueOnce(new Error('offline'))
    const legacy = [{ id: 'a', thumb: 't', width: 1, height: 1, createdAt: 1, data: 'd' }]
    await expect(migrateLegacyImages('u1', 'p1', legacy)).rejects.toThrow('offline')
  })
})
