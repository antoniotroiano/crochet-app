import { describe, expect, it } from 'vitest'
import { fromGauge, HOOK_SIZES } from './tools'

describe('fromGauge', () => {
  it('rechnet Maschen und Reihen für das Zielmaß aus', () => {
    expect(fromGauge({ stitches: 14, rows: 16 }, 30, 25)).toEqual({ stitches: 42, rows: 40 })
  })
  it('rundet auf ganze Zahlen', () => {
    expect(fromGauge({ stitches: 13, rows: 15 }, 22, 11)).toEqual({ stitches: 29, rows: 17 })
  })
  it('liefert nichts bei fehlenden oder ungültigen Werten', () => {
    expect(fromGauge({ stitches: 0, rows: 16 }, 30, 25)).toBeUndefined()
    expect(fromGauge({ stitches: 14, rows: 16 }, NaN, 25)).toBeUndefined()
    expect(fromGauge({ stitches: 14, rows: 16 }, 30, -2)).toBeUndefined()
  })
})

describe('HOOK_SIZES', () => {
  it('ist nach Größe aufsteigend sortiert', () => {
    const mm = HOOK_SIZES.map((h) => Number(h.mm.replace(',', '.')))
    expect(mm).toEqual([...mm].sort((a, b) => a - b))
  })
})
