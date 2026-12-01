import { Timestamp, serverTimestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import { emptyProgress, type PatternDraft } from '@/domain/pattern'
import {
  fromFirestore,
  stripUndefined,
  toCreateData,
  toMillis,
  toUpdateData,
} from './patternConverter'

const draft: PatternDraft = {
  title: 'Wal',
  description: undefined,
  tags: ['tier'],
  materials: [],
  sections: [
    {
      id: 's',
      title: 'Körper',
      notes: undefined,
      rows: [{ id: 'r', label: 'R1', instruction: 'x', stitchCount: undefined }],
    },
  ],
  source: 'manual',
  progress: emptyProgress(),
}

function hasUndefined(v: unknown): boolean {
  if (v === undefined) return true
  if (Array.isArray(v)) return v.some(hasUndefined)
  if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
    return Object.values(v).some(hasUndefined)
  }
  return false
}

describe('stripUndefined', () => {
  it('entfernt undefined tief, lässt null und Sonderobjekte unberührt', () => {
    const ts = Timestamp.fromMillis(5)
    const out = stripUndefined({
      a: undefined,
      b: null,
      c: { d: undefined, e: 1 },
      f: [{ g: undefined }],
      ts,
    })
    expect(out).toEqual({ b: null, c: { e: 1 }, f: [{}], ts })
    expect(out.ts).toBe(ts)
  })
})

describe('toMillis', () => {
  it('wandelt Timestamp, Date und Zahl um; sonst 0', () => {
    expect(toMillis(Timestamp.fromMillis(1234))).toBe(1234)
    expect(toMillis(new Date(99))).toBe(99)
    expect(toMillis(7)).toBe(7)
    expect(toMillis(null)).toBe(0)
  })
})

describe('toCreateData', () => {
  it('setzt ownerId und Server-Zeitstempel und enthält kein undefined', () => {
    const data = toCreateData('u1', draft)
    expect(data.ownerId).toBe('u1')
    expect(data.createdAt.isEqual(serverTimestamp())).toBe(true)
    expect(data.updatedAt.isEqual(serverTimestamp())).toBe(true)
    expect(hasUndefined(data)).toBe(false)
    expect(data).not.toHaveProperty('id')
  })
})

describe('toUpdateData', () => {
  it('undefined löscht das Feld, updatedAt kommt vom Server', () => {
    const data = toUpdateData({ title: 'Neu', category: undefined, sections: draft.sections })
    expect(data.title).toBe('Neu')
    expect(data.category.isEqual(toUpdateData({ category: undefined }).category)).toBe(true)
    expect(data.updatedAt.isEqual(serverTimestamp())).toBe(true)
    expect(hasUndefined(data.sections)).toBe(false)
  })
})

describe('fromFirestore', () => {
  const stored = {
    ...stripUndefined(draft),
    ownerId: 'u1',
    createdAt: Timestamp.fromMillis(1000),
    updatedAt: Timestamp.fromMillis(2000),
    unbekanntesFeld: 'ignoriert',
  }
  it('liest ein gültiges Dokument (id aus Dokument-ID, Zeitstempel in ms)', () => {
    const r = fromFirestore('abc', stored)
    expect(r.ok).toBe(true)
    if (r.ok) {
      expect(r.value).toMatchObject({
        id: 'abc',
        ownerId: 'u1',
        title: 'Wal',
        createdAt: 1000,
        updatedAt: 2000,
      })
      expect(r.value).not.toHaveProperty('unbekanntesFeld')
    }
  })
  it('meldet ungültige Dokumente mit Pfad statt zu werfen', () => {
    const r = fromFirestore('x', { ...stored, title: 5, sections: 'kaputt' })
    expect(r.ok).toBe(false)
    if (!r.ok) {
      expect(r.error).toMatch(/title/)
      expect(r.error).toMatch(/sections/)
    }
    expect(fromFirestore('y', {}).ok).toBe(false)
  })
})

describe('fromFirestore: deletedAt', () => {
  const stored = {
    ...draft,
    ownerId: 'u1',
    createdAt: Timestamp.fromMillis(1),
    updatedAt: Timestamp.fromMillis(2),
  }
  it('liest deletedAt als Millisekunden', () => {
    const r = fromFirestore('p1', { ...stored, deletedAt: Timestamp.fromMillis(99) })
    expect(r.ok && r.value.deletedAt).toBe(99)
  })
  it('lässt es ohne deletedAt (auch null) undefined', () => {
    const a = fromFirestore('p1', stored)
    const b = fromFirestore('p1', { ...stored, deletedAt: null })
    expect(a.ok && a.value.deletedAt).toBeUndefined()
    expect(b.ok && b.value.deletedAt).toBeUndefined()
  })
})
