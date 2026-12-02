import type { GroupRow, Pattern, Progress, Row, Section, Sized } from './pattern'

/**
 * Anleitungen mit Größen und Wiederholungsgruppen in eine einfache Form bringen:
 * - `pickSize`: Wert für die gewählte Größe (Objekt pro Größe → ein Wert).
 * - `counterSections`: Abschnitte mit Einzelreihen für Reihenzähler und Fortschritt; Gruppen sind
 *   in einzelne Reihen aufgelöst (mit berechneter Maschenzahl und eigener ID).
 */

export type PlainRowType = 'row' | 'round' | 'step'

/** Ist der Wert ein Objekt pro Größe? */
export function isPerSize<T>(value: Sized<T> | undefined): value is Record<string, T> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Wert für eine Größe; ohne passende Größe der erste Eintrag. */
export function pickSize<T>(value: Sized<T>, size: string | undefined): T
export function pickSize<T>(value: Sized<T> | undefined, size: string | undefined): T | undefined
export function pickSize<T>(value: Sized<T> | undefined, size: string | undefined): T | undefined {
  if (!isPerSize(value)) return value
  if (size !== undefined && size in value) return value[size]
  return Object.values(value)[0]
}

/** Gewählte Größe: aus dem Fortschritt, sonst die erste; ohne `sizes` undefined. */
export function activeSize(
  pattern: Pick<Pattern, 'sizes'>,
  progress?: Pick<Progress, 'size'>,
): string | undefined {
  const sizes = pattern.sizes ?? []
  if (sizes.length === 0) return undefined
  return progress?.size !== undefined && sizes.includes(progress.size) ? progress.size : sizes[0]
}

/** Bereich im Label, z. B. „R28–57“ → `{ prefix: 'R', from: 28, to: 57 }`. */
export function parseLabelRange(
  label: string,
): { prefix: string; from: number; to: number } | null {
  const m = /^(.*?)(\d+)\s*[–—-]\s*(\d+)\s*$/.exec(label.trim())
  if (!m) return null
  const from = Number(m[2])
  const to = Number(m[3])
  if (to < from) return null
  return { prefix: m[1], from, to }
}

/** Art eines Eintrags mit Standard `row`. */
export const typeOf = (row: Pick<Row, 'type'>): Row['type'] & string => row.type ?? 'row'

/** Eine Reihe (oder ein Schritt) mit Werten für eine Größe. Gruppen sind aufgelöst. */
export interface PlainRow {
  id: string
  label: string
  instruction: string
  type: PlainRowType
  stitchCount?: number
  repeat?: number
  /** Stammt die Reihe aus einer Wiederholungsgruppe: deren Angaben und der Durchgang (ab 1). */
  group?: { id: string; label: string; instruction: string; pass: number; passes: number }
}

export interface PlainSection {
  id: string
  title: string
  repeat?: number
  rows: PlainRow[]
}

/** Reihe einer Gruppe in einem bestimmten Durchgang und Wiederholung → eigene, stabile ID. */
export const expandedRowId = (groupId: string, pass: number, childId: string, rep: number) =>
  `${groupId}~${pass}~${childId}~${rep}`

/** Gehört die (aufgelöste) Reihen-ID zur Gruppe? */
export const isInGroup = (rowId: string | undefined, groupId: string) =>
  rowId !== undefined && rowId.startsWith(`${groupId}~`)

/** Maschenzahl vor dem Eintrag `index` (letzte bekannte im Abschnitt), sonst undefined. */
function countBefore(rows: readonly Row[], index: number, size: string | undefined) {
  for (let i = index - 1; i >= 0; i--) {
    const r = rows[i]
    if (typeOf(r) === 'step') continue
    return pickSize(r.stitchCount, size)
  }
  return undefined
}

/** Summe der Maschenänderung eines Gruppen-Durchgangs. */
export function groupPassChange(children: readonly GroupRow[], size: string | undefined): number {
  return children.reduce(
    (sum, c) => sum + (pickSize(c.stitchChange, size) ?? 0) * (pickSize(c.repeat, size) ?? 1),
    0,
  )
}

/** Anzahl Reihen einer Gruppe (Durchgänge × Reihen je Durchgang). */
export function groupRowTotal(group: Row, size: string | undefined): number {
  const passes = pickSize(group.repeat, size) ?? 1
  const perPass = (group.rows ?? []).reduce((sum, c) => sum + (pickSize(c.repeat, size) ?? 1), 0)
  return passes * perPass
}

/**
 * Startmaschenzahl einer Gruppe: die Maschenzahl davor; fehlt sie, rückwärts aus `stitchCount`
 * der Gruppe gerechnet. Ohne beides undefined.
 */
export function groupStartCount(
  rows: readonly Row[],
  index: number,
  size: string | undefined,
): number | undefined {
  const before = countBefore(rows, index, size)
  if (before !== undefined) return before
  const group = rows[index]
  const end = pickSize(group.stitchCount, size)
  if (end === undefined) return undefined
  return end - groupPassChange(group.rows ?? [], size) * (pickSize(group.repeat, size) ?? 1)
}

const plainType = (row: Pick<Row, 'type'>): PlainRowType => {
  const t = typeOf(row)
  return t === 'round' || t === 'step' ? t : 'row'
}

function expandGroup(rows: readonly Row[], index: number, size: string | undefined): PlainRow[] {
  const group = rows[index]
  const children = group.rows ?? []
  const passes = pickSize(group.repeat, size) ?? 1
  const groupLabel = pickSize(group.label, size)
  const range = parseLabelRange(groupLabel)
  let count = groupStartCount(rows, index, size)
  let number = range?.from ?? 0
  const result: PlainRow[] = []
  for (let pass = 1; pass <= passes; pass++) {
    for (const child of children) {
      const reps = pickSize(child.repeat, size) ?? 1
      const change = pickSize(child.stitchChange, size) ?? 0
      const childLabel = pickSize(child.label, size)
      for (let rep = 1; rep <= reps; rep++) {
        if (count !== undefined) count += change
        const label = range
          ? `${range.prefix}${number++}`
          : childLabel || groupLabel || `Gruppe ${pass}/${passes}`
        result.push({
          id: expandedRowId(group.id, pass, child.id, rep),
          label,
          instruction: pickSize(child.instruction, size),
          type: plainType(child),
          ...(count !== undefined ? { stitchCount: count } : {}),
          group: {
            id: group.id,
            label: groupLabel,
            instruction: pickSize(group.instruction, size),
            pass,
            passes,
          },
        })
      }
    }
  }
  return result
}

function plainRow(row: Row, size: string | undefined): PlainRow {
  const stitchCount = pickSize(row.stitchCount, size)
  const repeat = pickSize(row.repeat, size)
  return {
    id: row.id,
    label: pickSize(row.label, size),
    instruction: pickSize(row.instruction, size),
    type: plainType(row),
    ...(stitchCount !== undefined ? { stitchCount } : {}),
    ...(repeat !== undefined && repeat > 1 ? { repeat } : {}),
  }
}

/** Einträge eines Abschnitts für eine Größe; Gruppen in Einzelreihen aufgelöst. */
export function plainRows(rows: readonly Row[], size: string | undefined): PlainRow[] {
  return rows.flatMap((row, i) =>
    typeOf(row) === 'group' ? expandGroup(rows, i, size) : [plainRow(row, size)],
  )
}

const cache = new WeakMap<readonly Section[], Map<string, PlainSection[]>>()

/** Abschnitte für Zähler und Fortschritt (gecacht je Abschnittsliste und Größe). */
export function counterSections(
  pattern: Pick<Pattern, 'sections' | 'sizes'>,
  progress?: Pick<Progress, 'size'>,
): PlainSection[] {
  const size = activeSize(pattern, progress)
  let bySize = cache.get(pattern.sections)
  if (!bySize) {
    bySize = new Map()
    cache.set(pattern.sections, bySize)
  }
  const key = size ?? ''
  const hit = bySize.get(key)
  if (hit) return hit
  const result = pattern.sections.map((s): PlainSection => {
    const repeat = pickSize(s.repeat, size)
    return {
      id: s.id,
      title: s.title,
      ...(repeat !== undefined && repeat > 1 ? { repeat } : {}),
      rows: plainRows(s.rows, size),
    }
  })
  bySize.set(key, result)
  return result
}

/** Gezählte Reihen eines Abschnitts (Wiederholungen mitgezählt, Schritte nicht). */
export function sectionRowTotal(section: PlainSection): number {
  return section.rows.reduce((sum, r) => (r.type === 'step' ? sum : sum + (r.repeat ?? 1)), 0)
}

/**
 * Laufende Reihennummer (ab 1) im Abschnitt für die Reihe `rowId` in Wiederholung `repeatDone`
 * (0 = erste); bei Schritten undefined.
 */
export function rowNumberIn(
  section: PlainSection,
  rowId: string,
  repeatDone: number,
): number | undefined {
  let n = 0
  for (const r of section.rows) {
    if (r.id === rowId) {
      return r.type === 'step' ? undefined : n + Math.min(repeatDone, (r.repeat ?? 1) - 1) + 1
    }
    if (r.type !== 'step') n += r.repeat ?? 1
  }
  return undefined
}

/** Hinweis zur Struktur; `path` wie beim Import, z. B. `sections[6].rows[3].stitchCount`. */
export interface StructureWarning {
  path: string
  message: string
}

/**
 * Prüft Gruppen und Bereiche (für jede Größe):
 * - Maschenzahl vor der Gruppe + Summe aller `stitchChange` × Durchgänge muss `stitchCount` ergeben.
 * - Ein Label mit Bereich (`R28–57`) muss zur Anzahl der Reihen passen (`repeat` bzw. Gruppe).
 */
export function structureWarnings(
  pattern: Pick<Pattern, 'sections' | 'sizes'>,
): StructureWarning[] {
  const sizes: (string | undefined)[] = pattern.sizes?.length ? pattern.sizes : [undefined]
  const warnings: StructureWarning[] = []
  const seen = new Set<string>()
  const add = (path: string, message: string, size: string | undefined) => {
    const text = size !== undefined && sizes.length > 1 ? `${message} (Größe ${size})` : message
    const key = `${path}|${text}`
    if (!seen.has(key)) {
      seen.add(key)
      warnings.push({ path, message: text })
    }
  }
  pattern.sections.forEach((section, si) => {
    section.rows.forEach((row, ri) => {
      const path = `sections[${si}].rows[${ri}]`
      const type = typeOf(row)
      if (type === 'step') return
      for (const size of sizes) {
        if (type === 'group') {
          const end = pickSize(row.stitchCount, size)
          const before = countBefore(section.rows, ri, size)
          if (end !== undefined && before !== undefined) {
            const passes = pickSize(row.repeat, size) ?? 1
            const change = groupPassChange(row.rows ?? [], size)
            const expected = before + change * passes
            if (expected !== end) {
              add(
                `${path}.stitchCount`,
                `Maschenzahl geht nicht auf: ${before} + ${change} × ${passes} = ${expected}, angegeben sind ${end}.`,
                size,
              )
            }
          }
        }
        const label = pickSize(row.label, size)
        const range = parseLabelRange(label)
        if (!range) continue
        const span = range.to - range.from + 1
        const actual =
          type === 'group' ? groupRowTotal(row, size) : (pickSize(row.repeat, size) ?? 1)
        if (span !== actual) {
          add(
            `${path}.label`,
            `„${label}“ umfasst ${span} Reihen, eingetragen sind ${actual}.`,
            size,
          )
        }
      }
    })
  })
  return warnings
}
