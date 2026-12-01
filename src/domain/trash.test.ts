import { describe, expect, it } from 'vitest'
import { splitTrash, trashDaysLeft, TRASH_DAYS } from './trash'

const DAY = 24 * 60 * 60 * 1000
const now = Date.UTC(2026, 11, 1, 12)

describe('trashDaysLeft', () => {
  it('ist undefined für nicht gelöschte Einträge', () => {
    expect(trashDaysLeft({}, now)).toBeUndefined()
  })
  it('zählt von 30 Tagen herunter und rundet auf', () => {
    expect(trashDaysLeft({ deletedAt: now }, now)).toBe(TRASH_DAYS)
    expect(trashDaysLeft({ deletedAt: now - 10 * DAY }, now)).toBe(20)
    expect(trashDaysLeft({ deletedAt: now - 29.5 * DAY }, now)).toBe(1)
  })
  it('wird nie negativ', () => {
    expect(trashDaysLeft({ deletedAt: now - 30 * DAY }, now)).toBe(0)
    expect(trashDaysLeft({ deletedAt: now - 99 * DAY }, now)).toBe(0)
  })
})

describe('splitTrash', () => {
  it('trennt aktive, gelöschte (neueste zuerst) und abgelaufene', () => {
    const items = [
      { id: 'a' },
      { id: 'old', deletedAt: now - 5 * DAY },
      { id: 'gone', deletedAt: now - 31 * DAY },
      { id: 'new', deletedAt: now - 1 * DAY },
      { id: 'b' },
    ]
    const { active, trashed, expired } = splitTrash(items, now)
    expect(active.map((i) => i.id)).toEqual(['a', 'b'])
    expect(trashed.map((i) => i.id)).toEqual(['new', 'old'])
    expect(expired.map((i) => i.id)).toEqual(['gone'])
  })
  it('kommt mit leerer Liste klar', () => {
    expect(splitTrash([], now)).toEqual({ active: [], trashed: [], expired: [] })
  })
})
