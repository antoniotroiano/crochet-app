import { describe, expect, it } from 'vitest'
import { emptyProgress, type Pattern, type Progress } from './pattern'
import {
  adjustFreeCounter,
  cleanProgress,
  counterState,
  justReachedTarget,
  incrementRepeat,
  locateCurrent,
  nextRow,
  percentDone,
  prevRow,
  setCurrentRow,
  setRowNote,
  startNewRun,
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

describe('Abschnitt mit Durchgängen („Arme 2×“)', () => {
  // Körper (1×): k1; Arme (2×): a1, a2 (a2 selbst 2 Wiederholungen); Rand (1×): r1
  const q = {
    sections: [
      { id: 'k', title: 'Körper', rows: [{ id: 'k1', label: 'R1', instruction: 'x' }] },
      {
        id: 'arm',
        title: 'Arme',
        repeat: 2,
        rows: [
          { id: 'a1', label: 'R1', instruction: 'x' },
          { id: 'a2', label: 'R2', instruction: 'x', repeat: 2 },
        ],
      },
      { id: 'r', title: 'Rand', rows: [{ id: 'r1', label: 'R1', instruction: 'x' }] },
    ],
  } satisfies Pick<Pattern, 'sections'>
  const steps = (n: number) => {
    let s = emptyProgress()
    for (let i = 0; i < n; i++) s = nextRow(q, s)
    return s
  }

  it('springt nach der letzten Reihe zurück an den Anfang des Abschnitts', () => {
    // k1 | a1, a2, a2 | a1, a2, a2 | r1  → 8 Schritte bis fertig
    expect(steps(1)).toMatchObject({ rowId: 'a1', sectionPass: undefined })
    const s = steps(4) // k1, a1, a2, a2 erledigt
    expect(s).toMatchObject({ rowId: 'a1', sectionId: 'arm', sectionPass: 1, repeatDone: 0 })
    expect(s.doneRowIds).toEqual(['k1']) // die Reihen des Abschnitts beginnen von vorn
    expect(locateCurrent(q, s)).toMatchObject({ pass: 2, passes: 2 })
  })

  it('geht nach dem letzten Durchgang weiter und setzt den Durchgang zurück', () => {
    const s = steps(7)
    expect(s).toMatchObject({ rowId: 'r1', sectionId: 'r', sectionPass: undefined })
    expect(s.doneRowIds).toEqual(['k1', 'a1', 'a2'])
    expect(steps(8)).toMatchObject({ status: 'fertig' })
    expect(steps(9)).toEqual(steps(8)) // bleibt stehen
  })

  it('Prozentwert zählt alle Durchgänge mit (Gesamt 1 + 6 + 1 = 8)', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8].map((n) => percentDone(q, steps(n)))).toEqual([
      0, 13, 25, 38, 50, 63, 75, 88, 100,
    ])
  })

  it('prevRow macht jeden Schritt rückwärts exakt rückgängig', () => {
    for (let n = 8; n > 1; n--) {
      const back = prevRow(q, steps(n))
      expect({ ...back, status: 0 }).toEqual({ ...steps(n - 1), status: 0 })
    }
  })

  it('setCurrentRow bleibt im Durchgang, wenn der Abschnitt derselbe ist', () => {
    const inPass2 = steps(4) // arm, Durchgang 2, a1
    const s = setCurrentRow(q, inPass2, 'a2')
    expect(s).toMatchObject({ rowId: 'a2', sectionPass: 1 })
    expect(percentDone(q, s)).toBe(Math.round(((1 + 3 + 1) / 8) * 100))
    expect(setCurrentRow(q, inPass2, 'r1').sectionPass).toBeUndefined()
  })

  it('toggleRowDone auf allen Reihen des ersten Durchgangs ist noch nicht „fertig“', () => {
    let s = setCurrentRow(q, emptyProgress(), 'k1')
    for (const id of ['k1', 'a1', 'a2', 'r1']) s = toggleRowDone(q, s, id)
    expect(s.status).toBe('in_arbeit')
  })
})

describe('cleanProgress und Reihennotizen', () => {
  const q = {
    sections: [
      {
        id: 's',
        title: '',
        repeat: 2,
        rows: [
          { id: 'x', label: 'R1', instruction: '' },
          { id: 'y', label: 'R2', instruction: '' },
        ],
      },
    ],
  } satisfies Pick<Pattern, 'sections'>

  it('setRowNote speichert, trimmt und entfernt Notizen', () => {
    let s = setRowNote(q, emptyProgress(), 'x', '  Rot  ')
    expect(s.rowNotes).toEqual({ x: 'Rot' })
    s = setRowNote(q, s, 'y', 'blau')
    expect(Object.keys(s.rowNotes ?? {})).toEqual(['x', 'y'])
    s = setRowNote(q, setRowNote(q, s, 'x', ' '), 'y', '')
    expect(s.rowNotes).toBeUndefined()
    const same = emptyProgress()
    expect(setRowNote(q, same, 'nix', 'a')).toBe(same)
  })

  it('cleanProgress begrenzt den Durchgang und entfernt Notizen gelöschter Reihen', () => {
    const progress = {
      ...emptyProgress(),
      rowId: 'x',
      sectionId: 's',
      sectionPass: 5,
      rowNotes: { x: 'a', weg: 'b' },
    }
    expect(cleanProgress(q, progress)).toMatchObject({ sectionPass: 1, rowNotes: { x: 'a' } })
    expect(cleanProgress({ sections: [] }, progress)).toMatchObject({
      rowId: undefined,
      sectionPass: undefined,
      rowNotes: undefined,
    })
  })
})

describe('Durchgänge einer Anleitung', () => {
  const one = {
    sections: [{ id: 's', title: '', rows: [{ id: 'a', label: 'R1', instruction: 'x' }] }],
  }

  it('zählt das Fertigwerden als Durchgang und merkt sich das Datum', () => {
    const done = nextRow(one, emptyProgress())
    expect(done.status).toBe('fertig')
    expect(done.completedRuns).toBe(1)
    expect(done.lastCompletedAt).toBeTypeOf('number')
    expect(nextRow(one, done).completedRuns).toBe(1) // weiter drücken zählt nicht doppelt
  })

  it('nimmt den Durchgang zurück, wenn man aus „fertig“ einen Schritt zurückgeht', () => {
    const done = nextRow(one, emptyProgress())
    const back = prevRow(one, done)
    expect(back.status).not.toBe('fertig')
    expect(back.completedRuns).toBeUndefined()
    expect(back.lastCompletedAt).toBeUndefined()
  })

  it('startNewRun leert den Fortschritt, behält Notizen und Durchgänge', () => {
    const done = {
      ...nextRow(one, emptyProgress()),
      rowNotes: { a: 'Notiz' },
      freeCounter: 5,
    }
    const fresh = startNewRun(done)
    expect(fresh).toMatchObject({
      status: 'offen',
      doneRowIds: [],
      freeCounter: 0,
      completedRuns: 1,
      rowNotes: { a: 'Notiz' },
    })
    expect(fresh.lastCompletedAt).toBe(done.lastCompletedAt)
  })

  it('zählt einen älteren fertigen Stand ohne Zähler als einen Durchgang', () => {
    const old = { ...emptyProgress(), status: 'fertig' as const, doneRowIds: ['a'] }
    expect(startNewRun(old).completedRuns).toBe(1)
  })
})

describe('Fertige Anleitung erweitern (B1)', () => {
  const row = (id: string, repeat?: number) => ({ id, label: id, instruction: 'x', repeat })
  const finishAll = (pattern: Pick<Pattern, 'sections'>): Progress => {
    let s = emptyProgress()
    for (let i = 0; i < 30 && s.status !== 'fertig'; i++) s = nextRow(pattern, s)
    return s
  }

  it('„Weiter“ geht nach angehängter Reihe in die neue Reihe', () => {
    const before = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const done = finishAll(before)
    expect(done).toMatchObject({ status: 'fertig', rowId: 'b' })
    const after = { sections: [{ id: 's', title: '', rows: [row('a'), row('b'), row('c')] }] }
    const cleaned = cleanProgress(after, done)
    expect(cleaned.status).toBe('in_arbeit')
    expect(nextRow(after, cleaned)).toMatchObject({ rowId: 'c', doneRowIds: ['a', 'b'] })
  })

  it('„Weiter“ geht nach angehängtem Abschnitt in den neuen Abschnitt', () => {
    const before = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const done = finishAll(before)
    const after = {
      sections: [...before.sections, { id: 't', title: '', rows: [row('c')] }],
    }
    const next = nextRow(after, cleanProgress(after, done))
    expect(next).toMatchObject({ sectionId: 't', rowId: 'c' })
    expect(nextRow(after, next).status).toBe('fertig')
  })

  it('funktioniert auch bei wiederholtem Abschnitt (repeat: 2)', () => {
    const before = { sections: [{ id: 's', title: '', repeat: 2, rows: [row('a'), row('b')] }] }
    const done = finishAll(before)
    expect(done.status).toBe('fertig')
    const after = {
      sections: [{ id: 's', title: '', repeat: 2, rows: [row('a'), row('b'), row('c')] }],
    }
    const cleaned = cleanProgress(after, done)
    expect(nextRow(after, cleaned)).toMatchObject({ rowId: 'c', sectionPass: 1 })
    const again = {
      sections: [...before.sections, { id: 't', title: '', rows: [row('c')] }],
    }
    expect(nextRow(again, cleanProgress(again, done))).toMatchObject({ sectionId: 't', rowId: 'c' })
  })

  it('die allerletzte Reihe bleibt nach „fertig“ stehen', () => {
    const only = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const done = finishAll(only)
    expect(nextRow(only, done)).toBe(done)
  })

  it('zählt einen Durchgang nur einmal, auch wenn die fertige Anleitung erweitert wird', () => {
    const before = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const done = finishAll(before)
    expect(done.completedRuns).toBe(1)
    const after = { sections: [{ id: 's', title: '', rows: [row('a'), row('b'), row('c')] }] }
    const cleaned = cleanProgress(after, done)
    expect(cleaned.completedRuns).toBeUndefined()
    const second = finishAll2(after, cleaned)
    expect(second).toMatchObject({ status: 'fertig', completedRuns: 1 })
  })

  it('zieht bei früheren Durchgängen nur den zuletzt gezählten ab', () => {
    const before = { sections: [{ id: 's', title: '', rows: [row('a')] }] }
    const done = { ...finishAll(before), completedRuns: 3 }
    const after = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const cleaned = cleanProgress(after, done)
    expect(cleaned.completedRuns).toBe(2)
    expect(finishAll2(after, cleaned).completedRuns).toBe(3)
  })

  it('cleanProgress ohne Änderung an der Anleitung lässt die Zählung unberührt', () => {
    const only = { sections: [{ id: 's', title: '', rows: [row('a'), row('b')] }] }
    const done = finishAll(only)
    expect(cleanProgress(only, done).completedRuns).toBe(1)
  })

  function finishAll2(pattern: Pick<Pattern, 'sections'>, from: Progress): Progress {
    let s = from
    for (let i = 0; i < 30 && s.status !== 'fertig'; i++) s = nextRow(pattern, s)
    return s
  }
})
