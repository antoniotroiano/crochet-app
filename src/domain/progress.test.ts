import { describe, expect, it } from 'vitest'
import { emptyProgress, type Pattern, type Progress } from './pattern'
import {
  adjustFreeCounter,
  counterState,
  justReachedTarget,
  incrementRepeat,
  locateCurrent,
  nextRow,
  percentDone,
  prevRow,
  setCurrentRow,
  toggleRowDone,
} from './progress'

const p = {
  sections: [
    {
      id: 's1',
      title: 'Kopf',
      rows: [
        { id: 'a', label: 'R1', instruction: '6 fM' },
        { id: 'b', label: 'R2-4', instruction: '12 fM', repeat: 3 },
      ],
    },
    { id: 'leer', title: 'Leer', rows: [] },
    { id: 's2', title: 'Arm', rows: [{ id: 'c', label: 'R1', instruction: '8 fM' }] },
  ],
} satisfies Pick<Pattern, 'sections'>

describe('nextRow', () => {
  it('startet bei der ersten Reihe und zählt sie ab', () => {
    const s = nextRow(p, emptyProgress())
    expect(s.rowId).toBe('b') // R1 hat repeat 1 → direkt erledigt, weiter zu b
    expect(s.sectionId).toBe('s1')
    expect(s.doneRowIds).toEqual(['a'])
    expect(s.status).toBe('in_arbeit')
  })
  it('geht erst nach allen Wiederholungen zur nächsten Reihe (repeat 3)', () => {
    let s = nextRow(p, emptyProgress()) // a erledigt → b
    s = nextRow(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 1 })
    s = nextRow(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 2 })
    s = nextRow(p, s)
    expect(s).toMatchObject({ rowId: 'c', sectionId: 's2', repeatDone: 0 }) // leerer Abschnitt übersprungen
    expect(s.doneRowIds).toEqual(['a', 'b'])
  })
  it('schließt nach der letzten Reihe ab und bleibt dann stehen', () => {
    let s = emptyProgress()
    for (let i = 0; i < 5; i++) s = nextRow(p, s)
    expect(s.status).toBe('fertig')
    expect(s.rowId).toBe('c')
    expect(s.doneRowIds).toEqual(['a', 'b', 'c'])
    expect(nextRow(p, s)).toEqual(s)
  })
  it('ändert bei Anleitung ohne Reihen nichts', () => {
    const empty = { sections: [{ id: 'x', title: '', rows: [] }] }
    expect(nextRow(empty, emptyProgress())).toEqual(emptyProgress())
  })
  it('fällt bei unbekannter rowId auf die erste offene Reihe zurück', () => {
    const s = nextRow(p, { ...emptyProgress(), rowId: 'weg' })
    expect(s.doneRowIds).toEqual(['a'])
  })
})

describe('prevRow', () => {
  it('macht Schritte von nextRow rückgängig', () => {
    let s = emptyProgress()
    for (let i = 0; i < 3; i++) s = nextRow(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 2 })
    s = prevRow(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 1 })
    s = prevRow(p, s)
    s = prevRow(p, s)
    expect(s).toMatchObject({ rowId: 'a', repeatDone: 0 })
    expect(s.doneRowIds).toEqual([])
  })
  it('geht aus „fertig“ zurück in „in_arbeit“', () => {
    let s = emptyProgress()
    for (let i = 0; i < 5; i++) s = nextRow(p, s)
    s = prevRow(p, s)
    expect(s.status).toBe('in_arbeit')
    expect(s.doneRowIds).toEqual(['a', 'b'])
    expect(s).toMatchObject({ rowId: 'c', repeatDone: 0 })
  })
  it('springt in die letzte Wiederholung der vorigen Reihe', () => {
    let s = emptyProgress()
    for (let i = 0; i < 4; i++) s = nextRow(p, s) // jetzt bei c
    s = prevRow(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 2 })
    expect(s.doneRowIds).toEqual(['a'])
  })
  it('bleibt am Anfang unverändert', () => {
    expect(prevRow(p, emptyProgress())).toEqual(emptyProgress())
  })
})

describe('incrementRepeat', () => {
  it('zählt hoch, aber höchstens bis repeat, ohne die Reihe zu wechseln', () => {
    let s: Progress = { ...emptyProgress(), rowId: 'b', sectionId: 's1' }
    for (let i = 0; i < 5; i++) s = incrementRepeat(p, s)
    expect(s).toMatchObject({ rowId: 'b', repeatDone: 3 })
  })
})

describe('toggleRowDone', () => {
  it('hakt ab und entfernt den Haken wieder', () => {
    let s = toggleRowDone(p, emptyProgress(), 'a')
    expect(s.doneRowIds).toEqual(['a'])
    expect(s.status).toBe('in_arbeit')
    s = toggleRowDone(p, s, 'a')
    expect(s.doneRowIds).toEqual([])
  })
  it('alle abgehakt → fertig; Haken weg → in_arbeit', () => {
    let s = emptyProgress()
    for (const id of ['a', 'b', 'c']) s = toggleRowDone(p, s, id)
    expect(s.status).toBe('fertig')
    s = toggleRowDone(p, s, 'b')
    expect(s.status).toBe('in_arbeit')
  })
  it('ignoriert unbekannte Reihen', () => {
    expect(toggleRowDone(p, emptyProgress(), 'x')).toEqual(emptyProgress())
  })
})

describe('percentDone', () => {
  it('ist 0 ohne Reihen und ohne Fortschritt', () => {
    expect(percentDone({ sections: [] }, emptyProgress())).toBe(0)
    expect(percentDone(p, emptyProgress())).toBe(0)
  })
  it('gewichtet nach Wiederholungen (gesamt 5)', () => {
    let s = emptyProgress()
    s = nextRow(p, s) // a fertig: 1/5
    expect(percentDone(p, s)).toBe(20)
    s = nextRow(p, s) // b 1 von 3: 2/5
    expect(percentDone(p, s)).toBe(40)
  })
  it('ist 100 wenn alles erledigt, ignoriert veraltete IDs', () => {
    let s = emptyProgress()
    for (let i = 0; i < 5; i++) s = nextRow(p, s)
    expect(percentDone(p, s)).toBe(100)
    expect(percentDone(p, { ...s, doneRowIds: [...s.doneRowIds, 'geloescht'] })).toBe(100)
  })
})

describe('setCurrentRow', () => {
  it('markiert alle Reihen davor als erledigt, die Reihe und danach als offen', () => {
    const s = setCurrentRow(p, emptyProgress(), 'c')
    expect(s.rowId).toBe('c')
    expect(s.sectionId).toBe('s2')
    expect(s.doneRowIds).toEqual(['a', 'b'])
    expect(s.repeatDone).toBe(0)
    expect(s.status).toBe('in_arbeit')
  })
  it('springt auch zurück und öffnet spätere Reihen wieder', () => {
    let s = setCurrentRow(p, emptyProgress(), 'c')
    s = setCurrentRow(p, s, 'a')
    expect(s.doneRowIds).toEqual([])
    expect(s.rowId).toBe('a')
  })
  it('lässt den freien Zähler stehen und ignoriert unbekannte Reihen', () => {
    const start = { ...emptyProgress(), freeCounter: 7 }
    expect(setCurrentRow(p, start, 'b').freeCounter).toBe(7)
    expect(setCurrentRow(p, start, 'nix')).toBe(start)
  })
  it('danach lässt sich normal weiterschalten', () => {
    const s = nextRow(p, setCurrentRow(p, emptyProgress(), 'b'))
    expect(s.rowId).toBe('b')
    expect(s.repeatDone).toBe(1)
  })
})

describe('adjustFreeCounter', () => {
  it('zählt hoch und runter, nie unter 0', () => {
    let s = adjustFreeCounter(emptyProgress(), 1)
    s = adjustFreeCounter(s, 1)
    expect(s.freeCounter).toBe(2)
    expect(adjustFreeCounter(s, -5).freeCounter).toBe(0)
  })
})

describe('locateCurrent', () => {
  it('zeigt am Anfang die erste Reihe und die nächste', () => {
    const pos = locateCurrent(p, emptyProgress())
    expect(pos).toMatchObject({ index: 0, total: 3, repeat: 1, repeatDone: 0 })
    expect(pos?.row.id).toBe('a')
    expect(pos?.next?.row.id).toBe('b')
  })
  it('kennt Wiederholungen und Abschnittswechsel (leere Abschnitte werden übersprungen)', () => {
    let s = nextRow(p, emptyProgress()) // → b
    s = nextRow(p, s)
    expect(locateCurrent(p, s)).toMatchObject({ repeatDone: 1, repeat: 3 })
    s = nextRow(p, nextRow(p, s)) // b fertig → c
    const pos = locateCurrent(p, s)
    expect(pos?.section.id).toBe('s2')
    expect(pos?.next).toBeUndefined()
  })
  it('liefert null ohne Reihen', () => {
    expect(locateCurrent({ sections: [] }, emptyProgress())).toBeNull()
  })
})

describe('Zähler pro Reihe', () => {
  const counting: Progress = { ...emptyProgress(), freeCounter: 6 }

  it('counterState: ohne Ziel none, sonst below/reached/over', () => {
    expect(counterState(5, undefined)).toBe('none')
    expect(counterState(5, 0)).toBe('none')
    expect(counterState(5, 6)).toBe('below')
    expect(counterState(6, 6)).toBe('reached')
    expect(counterState(7, 6)).toBe('over')
  })

  it('justReachedTarget: nur beim Erreichen, nicht beim Verlassen oder ohne Ziel', () => {
    expect(justReachedTarget(5, 6, 6)).toBe(true)
    expect(justReachedTarget(6, 7, 6)).toBe(false)
    expect(justReachedTarget(7, 6, 6)).toBe(true) // von zu viel zurück aufs Ziel
    expect(justReachedTarget(6, 6, 6)).toBe(false)
    expect(justReachedTarget(5, 6, undefined)).toBe(false)
  })

  it('nextRow setzt den Zähler nur mit resetCounter zurück', () => {
    expect(nextRow(p, counting).freeCounter).toBe(6)
    const next = nextRow(p, counting, { resetCounter: true })
    expect(next.freeCounter).toBe(0)
    expect(next.rowId).toBe('b')
  })

  it('nextRow setzt auch bei der nächsten Wiederholung zurück (neuer Durchgang)', () => {
    const inB = { ...counting, rowId: 'b', repeatDone: 0 }
    const next = nextRow(p, inB, { resetCounter: true })
    expect(next.repeatDone).toBe(1)
    expect(next.freeCounter).toBe(0)
  })

  it('nach der letzten Reihe bleibt alles (und der Zähler) unverändert', () => {
    const last = nextRow(p, nextRow(p, nextRow(p, nextRow(p, nextRow(p, emptyProgress())))))
    expect(last.status).toBe('fertig')
    const again = { ...last, freeCounter: 4 }
    expect(nextRow(p, again, { resetCounter: true })).toBe(again)
  })

  it('prevRow setzt mit resetCounter zurück, am Anfang bleibt der Zähler', () => {
    const inB = { ...nextRow(p, emptyProgress()), freeCounter: 9 }
    expect(prevRow(p, inB, { resetCounter: true }).freeCounter).toBe(0)
    expect(prevRow(p, inB).freeCounter).toBe(9)
    const start = { ...emptyProgress(), freeCounter: 3 }
    expect(prevRow(p, start, { resetCounter: true })).toBe(start)
  })
})
