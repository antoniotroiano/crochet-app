import { describe, expect, it } from 'vitest'
import { parseQuickRows } from './quickRows'

describe('parseQuickRows', () => {
  it('liest Label, Anweisung, Maschenzahl und Wiederholung', () => {
    const rows = parseQuickRows('R1: 6 fM in Fadenring (6)\nR2: 6 zun (12)\nR3–5: 12 fM (12) x3')
    expect(rows).toHaveLength(3)
    expect(rows[0]).toMatchObject({ label: 'R1', instruction: '6 fM in Fadenring', stitchCount: 6 })
    expect(rows[2]).toMatchObject({ label: 'R3–5', stitchCount: 12, repeat: 3 })
    expect(new Set(rows.map((r) => r.id)).size).toBe(3)
  })
  it('vergibt fehlende Labels ab dem Startindex und überspringt Leerzeilen', () => {
    const rows = parseQuickRows('- 6 fM\n\n* 12 fM', 4)
    expect(rows.map((r) => r.label)).toEqual(['R5', 'R6'])
    expect(rows.map((r) => r.instruction)).toEqual(['6 fM', '12 fM'])
  })
  it('liefert bei leerer Eingabe nichts', () => {
    expect(parseQuickRows('  \n\n')).toEqual([])
  })
})
