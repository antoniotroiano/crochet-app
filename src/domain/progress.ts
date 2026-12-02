import { emptyProgress, type Pattern, type Progress } from './pattern'
import {
  counterSections,
  rowNumberIn,
  sectionRowTotal,
  type PlainRow,
  type PlainSection,
} from './structure'

/** Abschnitte (und ggf. Größen) einer Anleitung; Gruppen werden für den Zähler aufgelöst. */
type PatternRows = Pick<Pattern, 'sections'> & Partial<Pick<Pattern, 'sizes'>>

type Row = PlainRow
type Section = PlainSection

interface FlatRow {
  sectionId: string
  section: Section
  row: Row
}

const repeatOf = (row: Row): number => row.repeat ?? 1
const sectionRepeatOf = (section: Section): number => section.repeat ?? 1
/** Aktueller Durchgang (ab 0), nie über den letzten Durchgang des Abschnitts hinaus. */
const passIn = (progress: Progress, section: Section): number =>
  Math.min(progress.sectionPass ?? 0, sectionRepeatOf(section) - 1)

/** Alle Einzelreihen für die gewählte Größe (Gruppen aufgelöst). */
function flatten(pattern: PatternRows, progress: Progress): FlatRow[] {
  return counterSections(pattern, progress).flatMap((section) =>
    section.rows.map((row) => ({ sectionId: section.id, section, row })),
  )
}

/** Index der aktuellen Reihe; fehlt/ungültig → erste nicht erledigte Reihe, sonst 0. */
function currentIndex(flat: FlatRow[], progress: Progress): number {
  const byId = flat.findIndex((f) => f.row.id === progress.rowId)
  if (byId >= 0) return byId
  const firstOpen = flat.findIndex((f) => !progress.doneRowIds.includes(f.row.id))
  return firstOpen >= 0 ? firstOpen : 0
}

function deriveStatus(flat: FlatRow[], progress: Progress): Progress['status'] {
  const done = flat.filter((f) => progress.doneRowIds.includes(f.row.id)).length
  if (flat.length > 0 && done === flat.length && repeatsFinished(flat, progress)) return 'fertig'
  if (done > 0 || progress.repeatDone > 0 || progress.rowId !== undefined) return 'in_arbeit'
  return 'offen'
}

/**
 * Sind alle Durchgänge wiederholter Abschnitte erledigt? Abschnitte vor dem Cursor gelten als
 * komplett, der Cursor-Abschnitt muss im letzten Durchgang stehen; alle anderen zählen nur einmal.
 */
function repeatsFinished(flat: FlatRow[], progress: Progress): boolean {
  const sections = [...new Map(flat.map((f) => [f.sectionId, f.section])).values()]
  const cursor = sections.findIndex((s) => s.rows.some((r) => r.id === progress.rowId))
  return sections.every((s, i) => {
    if (sectionRepeatOf(s) === 1 || i < cursor) return true
    return i === cursor && passIn(progress, s) >= sectionRepeatOf(s) - 1
  })
}

/**
 * Setzt den Cursor auf eine Reihe. Der Durchgang bleibt, solange der Abschnitt derselbe ist,
 * sonst beginnt er bei 0; `pass` überschreibt das.
 */
function withCursor(progress: Progress, f: FlatRow, repeatDone: number, pass?: number): Progress {
  const p = pass ?? (f.sectionId === progress.sectionId ? passIn(progress, f.section) : 0)
  return {
    ...progress,
    sectionId: f.sectionId,
    rowId: f.row.id,
    repeatDone,
    sectionPass: p > 0 ? p : undefined,
  }
}

const withoutRows = (ids: readonly string[], rows: readonly Row[]): string[] =>
  ids.filter((id) => !rows.some((r) => r.id === id))

export interface StepOptions {
  /** Maschenzähler beim Weiter-/Zurückgehen auf 0 setzen (nur wenn sich wirklich etwas ändert). */
  resetCounter?: boolean
}

function withCounter(before: Progress, after: Progress, options?: StepOptions): Progress {
  if (after === before || !options?.resetCounter) return after
  return { ...after, freeCounter: 0 }
}

/**
 * Wird die Anleitung mit diesem Schritt fertig, zählt das als abgeschlossener Durchgang
 * (Anzahl und Datum). Ein Schritt zurück aus „fertig“ nimmt ihn wieder weg.
 */
function trackCompletion(before: Progress, after: Progress, undo = false): Progress {
  const runs = after.completedRuns ?? 0
  if (after.status === 'fertig' && before.status !== 'fertig') {
    return { ...after, completedRuns: runs + 1, lastCompletedAt: Date.now() }
  }
  if (undo && before.status === 'fertig' && after.status !== 'fertig' && runs > 0) {
    return runs > 1
      ? { ...after, completedRuns: runs - 1 }
      : { ...after, completedRuns: undefined, lastCompletedAt: undefined }
  }
  return after
}

/**
 * Neuer Durchgang: alle Reihen offen, Zähler auf 0. Reihennotizen sowie Anzahl und Datum der
 * bisherigen Durchgänge bleiben.
 */
export function startNewRun(progress: Progress): Progress {
  const next: Progress = { ...emptyProgress(), rowNotes: progress.rowNotes }
  // Ältere Daten kennen den Zähler nicht: ein fertiger Stand zählt dann als ein Durchgang.
  const runs = progress.completedRuns ?? (progress.status === 'fertig' ? 1 : 0)
  if (runs > 0) next.completedRuns = runs
  if (progress.lastCompletedAt !== undefined) next.lastCompletedAt = progress.lastCompletedAt
  return next
}

/** Eine Wiederholung der aktuellen Reihe zählen; wechselt nie die Reihe. */
export function incrementRepeat(pattern: PatternRows, progress: Progress): Progress {
  const flat = flatten(pattern, progress)
  if (flat.length === 0) return progress
  const cur = flat[currentIndex(flat, progress)]
  const repeatDone = Math.min(repeatOf(cur.row), progress.repeatDone + 1)
  const next = withCursor(progress, cur, repeatDone)
  return trackCompletion(progress, { ...next, status: deriveStatus(flat, next) })
}

/**
 * „Fertig / Weiter“: zählt eine Wiederholung. Sind alle Wiederholungen der Reihe erledigt,
 * wird sie abgehakt und die nächste Reihe wird aktuell. Nach der letzten Reihe: Status „fertig“.
 */
function nextRowCore(pattern: PatternRows, progress: Progress): Progress {
  const flat = flatten(pattern, progress)
  if (flat.length === 0) return progress
  const idx = currentIndex(flat, progress)
  const cur = flat[idx]
  const repeat = repeatOf(cur.row)
  if (progress.repeatDone >= repeat && progress.doneRowIds.includes(cur.row.id)) {
    // Nur die allerletzte Reihe im letzten Durchgang bleibt stehen; gibt es dahinter eine Reihe
    // (z. B. nach dem Erweitern einer fertigen Anleitung), geht es normal weiter.
    if (!flat[idx + 1] && passIn(progress, cur.section) >= sectionRepeatOf(cur.section) - 1) {
      return progress // letzte Reihe bereits abgeschlossen
    }
  }
  const counted = Math.min(repeat, progress.repeatDone + 1)
  if (counted < repeat) {
    const next = withCursor(progress, cur, counted)
    return { ...next, status: deriveStatus(flat, next) }
  }
  const doneRowIds = progress.doneRowIds.includes(cur.row.id)
    ? progress.doneRowIds
    : [...progress.doneRowIds, cur.row.id]
  const following = flat[idx + 1]
  const pass = passIn(progress, cur.section)
  if (following && following.sectionId === cur.sectionId) {
    return finish(flat, withCursor({ ...progress, doneRowIds }, following, 0, pass))
  }
  // Letzte Reihe des Abschnitts: noch ein Durchgang oder weiter zum nächsten Abschnitt.
  if (pass + 1 < sectionRepeatOf(cur.section)) {
    const first = flat.find((f) => f.sectionId === cur.sectionId) as FlatRow
    const reset = withoutRows(doneRowIds, cur.section.rows)
    return finish(flat, withCursor({ ...progress, doneRowIds: reset }, first, 0, pass + 1))
  }
  if (following) return finish(flat, withCursor({ ...progress, doneRowIds }, following, 0, 0))
  return finish(flat, withCursor({ ...progress, doneRowIds }, cur, repeat, pass))
}

const finish = (flat: FlatRow[], next: Progress): Progress => ({
  ...next,
  status: deriveStatus(flat, next),
})

export function nextRow(pattern: PatternRows, progress: Progress, options?: StepOptions): Progress {
  return trackCompletion(progress, withCounter(progress, nextRowCore(pattern, progress), options))
}

/** „Zurück“/„Rückgängig“: macht den letzten Schritt von `nextRow` rückgängig. */
function prevRowCore(pattern: PatternRows, progress: Progress): Progress {
  const flat = flatten(pattern, progress)
  if (flat.length === 0) return progress
  const idx = currentIndex(flat, progress)
  const cur = flat[idx]
  if (progress.repeatDone > 0) {
    const next = withCursor(
      { ...progress, doneRowIds: progress.doneRowIds.filter((id) => id !== cur.row.id) },
      cur,
      progress.repeatDone - 1,
    )
    return { ...next, status: deriveStatus(flat, next) }
  }
  const prev = flat[idx - 1]
  const pass = passIn(progress, cur.section)
  if (!prev || prev.sectionId !== cur.sectionId) {
    // Erste Reihe des Abschnitts: zurück in den vorigen Durchgang (letzte Reihe) dieses Abschnitts.
    if (pass > 0) {
      const lastRow = cur.section.rows[cur.section.rows.length - 1]
      const lastFlat = flat.find((f) => f.row.id === lastRow.id) as FlatRow
      const others = cur.section.rows.slice(0, -1).map((r) => r.id)
      const done = [...new Set([...progress.doneRowIds, ...others])].filter(
        (id) => id !== lastRow.id,
      )
      return finish(
        flat,
        withCursor({ ...progress, doneRowIds: done }, lastFlat, repeatOf(lastRow) - 1, pass - 1),
      )
    }
    if (!prev) return progress
  }
  // Vorige Reihe; in einem früheren Abschnitt steht dieser im letzten Durchgang.
  const prevPass = prev.sectionId === cur.sectionId ? pass : sectionRepeatOf(prev.section) - 1
  return finish(
    flat,
    withCursor(
      { ...progress, doneRowIds: progress.doneRowIds.filter((id) => id !== prev.row.id) },
      prev,
      repeatOf(prev.row) - 1,
      prevPass,
    ),
  )
}

/** Reihe abhaken bzw. Haken entfernen (z. B. in der Detailansicht). */
export function toggleRowDone(pattern: PatternRows, progress: Progress, rowId: string): Progress {
  const flat = flatten(pattern, progress)
  const target = flat.find((f) => f.row.id === rowId)
  if (!target) return progress
  const isDone = progress.doneRowIds.includes(rowId)
  const doneRowIds = isDone
    ? progress.doneRowIds.filter((id) => id !== rowId)
    : [...progress.doneRowIds, rowId]
  let next: Progress = { ...progress, doneRowIds }
  if (progress.rowId === rowId) {
    next = { ...next, repeatDone: isDone ? 0 : repeatOf(target.row) }
  }
  return trackCompletion(progress, { ...next, status: deriveStatus(flat, next) })
}

export function prevRow(pattern: PatternRows, progress: Progress, options?: StepOptions): Progress {
  return trackCompletion(
    progress,
    withCounter(progress, prevRowCore(pattern, progress), options),
    true,
  )
}

/** Fortschritt in ganzen Prozent (0–100), gewichtet nach Wiederholungen und Durchgängen. */
export function percentDone(pattern: PatternRows, progress: Progress): number {
  const cursor = flatten(pattern, progress).find((f) => f.row.id === progress.rowId)
  let total = 0
  let done = 0
  for (const section of counterSections(pattern, progress)) {
    const weight = section.rows.reduce((sum, r) => sum + repeatOf(r), 0)
    const rowsDone = section.rows.reduce((sum, r) => {
      if (progress.doneRowIds.includes(r.id)) return sum + repeatOf(r)
      if (r.id === progress.rowId) return sum + Math.min(progress.repeatDone, repeatOf(r))
      return sum
    }, 0)
    total += weight * sectionRepeatOf(section)
    if (cursor?.sectionId === section.id) done += passIn(progress, section) * weight + rowsDone
    else if (section.rows.every((r) => progress.doneRowIds.includes(r.id))) {
      done += weight * sectionRepeatOf(section)
    } else done += rowsDone
  }
  return total === 0 ? 0 : Math.round((done / total) * 100)
}

/**
 * Bereinigt den Fortschritt nach dem Bearbeiten: entfernt abgehakte Reihen, die es nicht mehr gibt,
 * setzt den Cursor zurück, wenn die aktuelle Reihe gelöscht wurde, und leitet den Status neu ab.
 * Fällt der Status dabei von „fertig“ zurück, wird der Durchgang wieder abgezogen (wie bei `prevRow`).
 */
export function cleanProgress(pattern: PatternRows, progress: Progress): Progress {
  const flat = flatten(pattern, progress)
  const ids = new Set(flat.map((f) => f.row.id))
  const doneRowIds = progress.doneRowIds.filter((id) => ids.has(id))
  const cur = flat.find((f) => f.row.id === progress.rowId)
  const pass = cur ? passIn(progress, cur.section) : 0
  const next: Progress = cur
    ? {
        ...progress,
        doneRowIds,
        sectionId: cur.sectionId,
        repeatDone: Math.min(progress.repeatDone, repeatOf(cur.row)),
        sectionPass: pass > 0 ? pass : undefined,
      }
    : {
        ...progress,
        doneRowIds,
        sectionId: undefined,
        rowId: undefined,
        repeatDone: 0,
        sectionPass: undefined,
      }
  const notes = Object.entries(progress.rowNotes ?? {}).filter(([id]) => ids.has(id))
  next.rowNotes = notes.length > 0 ? Object.fromEntries(notes) : undefined
  // Wird eine fertige Anleitung erweitert, zählt der Durchgang erst beim erneuten Fertigwerden.
  return trackCompletion(progress, { ...next, status: deriveStatus(flat, next) }, true)
}

/**
 * „Reihe antippen → aktuelle Reihe“: alle Reihen davor gelten als erledigt, diese und alle danach als offen.
 * Unbekannte Reihe → unverändert. Der freie Zähler bleibt.
 */
export function setCurrentRow(pattern: PatternRows, progress: Progress, rowId: string): Progress {
  const flat = flatten(pattern, progress)
  const idx = flat.findIndex((f) => f.row.id === rowId)
  if (idx < 0) return progress
  const next = withCursor(
    { ...progress, doneRowIds: flat.slice(0, idx).map((f) => f.row.id) },
    flat[idx],
    0,
  )
  return finish(flat, next)
}

/** Kurze Notiz zu einer Reihe setzen; leerer Text entfernt sie. Unbekannte Reihe → unverändert. */
export function setRowNote(
  pattern: PatternRows,
  progress: Progress,
  rowId: string,
  text: string,
): Progress {
  if (!flatten(pattern, progress).some((f) => f.row.id === rowId)) return progress
  const notes = { ...progress.rowNotes }
  const note = text.trim()
  if (note) notes[rowId] = note
  else delete notes[rowId]
  return { ...progress, rowNotes: Object.keys(notes).length > 0 ? notes : undefined }
}

/** Freier Zähler (unabhängig von den Reihen), nie unter 0. */
export function adjustFreeCounter(progress: Progress, delta: number): Progress {
  return { ...progress, freeCounter: Math.max(0, progress.freeCounter + delta) }
}

export type CounterState = 'none' | 'below' | 'reached' | 'over'

/** Zählerstand gegen die Ziel-Maschenzahl der Reihe; ohne Ziel (oder 0) `none`. */
export function counterState(count: number, target: number | undefined): CounterState {
  if (target === undefined || target <= 0) return 'none'
  if (count < target) return 'below'
  return count === target ? 'reached' : 'over'
}

/** Hat der Zähler mit dieser Änderung genau das Ziel erreicht (und stand vorher nicht darauf)? */
export function justReachedTarget(
  before: number,
  after: number,
  target: number | undefined,
): boolean {
  return counterState(after, target) === 'reached' && counterState(before, target) !== 'reached'
}

export interface CurrentPosition {
  section: Section
  row: Row
  /** Position in der Gesamtliste (ab 0) und Gesamtzahl der Reihen. */
  index: number
  total: number
  /** Wiederholungen der aktuellen Reihe: erledigte und insgesamt. */
  repeatDone: number
  repeat: number
  /** Durchgang des Abschnitts: aktueller (ab 1) und insgesamt. */
  pass: number
  passes: number
  /** Laufende Reihennummer im Abschnitt (Wiederholungen mitgezählt; bei Schritten undefined). */
  rowNumber?: number
  /** Gezählte Reihen im Abschnitt (ohne Schritte). */
  rowTotal: number
  /** Nächste Reihe (kann in einem anderen Abschnitt liegen). */
  next?: { section: Section; row: Row }
}

/** Wo steht die Person gerade? `null`, wenn die Anleitung keine Reihen hat. */
export function locateCurrent(pattern: PatternRows, progress: Progress): CurrentPosition | null {
  const flat = flatten(pattern, progress)
  if (flat.length === 0) return null
  const index = currentIndex(flat, progress)
  const cur = flat[index]
  const following = flat[index + 1]
  const repeatDone = Math.min(progress.repeatDone, repeatOf(cur.row))
  return {
    section: cur.section,
    row: cur.row,
    index,
    total: flat.length,
    repeatDone,
    repeat: repeatOf(cur.row),
    pass: passIn(progress, cur.section) + 1,
    passes: sectionRepeatOf(cur.section),
    rowNumber: rowNumberIn(cur.section, cur.row.id, repeatDone),
    rowTotal: sectionRowTotal(cur.section),
    next: following && { section: following.section, row: following.row },
  }
}
