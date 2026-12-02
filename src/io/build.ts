import {
  emptyProgress,
  type Difficulty,
  type Dimensions,
  type GaugeDetails,
  type GroupRow,
  type Link,
  type Measurement,
  type PatternDraft,
  type Row,
  type RowType,
  type Section,
  type Sized,
  type YarnAmount,
} from '@/domain/pattern'
import { limitProblems, normalizeTags } from '@/domain/pattern'
import { isPerSize } from '@/domain/structure'
import { newId } from '@/lib/ids'
import type { ImportError } from './result'

/** Zwischenformat der Importer (noch ohne IDs und Standardwerte). */
export interface RowInput {
  type?: RowType
  label?: Sized<string>
  instruction?: Sized<string>
  stitchCount?: Sized<number>
  repeat?: Sized<number>
  stitchChange?: Sized<number>
  rows?: RowInput[]
}
export interface SectionInput {
  title?: string
  description?: string
  notes?: string
  dimensions?: Dimensions
  repeat?: Sized<number>
  rows: RowInput[]
}
export interface DraftInput {
  title: string
  description?: string
  category?: string
  tags?: string[]
  difficulty?: Difficulty
  hookSize?: string
  yarn?: string
  yarnAmount?: YarnAmount
  materials?: string[]
  gauge?: string | GaugeDetails
  measurements?: Measurement[]
  links?: Link[]
  sizes?: string[]
  abbreviations?: Record<string, string>
  sections?: SectionInput[]
  notes?: string
}

/** Entfernt Schlüssel mit Wert `undefined`. */
export function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

/** Getrimmter Text; leer → undefined. */
export function clean(s: string | null | undefined): string | undefined {
  const t = s?.trim()
  return t ? t : undefined
}

/** Text oder Text pro Größe, getrimmt. */
function trimSized(value: Sized<string> | undefined): Sized<string> | undefined {
  if (value === undefined) return undefined
  if (isPerSize(value)) {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, v.trim()]))
  }
  return value.trim()
}

/** Wiederholung 1 ist Standard und entfällt (auch pro Größe, wenn überall 1). */
function cleanRepeat(value: Sized<number> | undefined): Sized<number> | undefined {
  if (value === undefined) return undefined
  if (isPerSize(value)) return Object.values(value).every((v) => v <= 1) ? undefined : value
  return value > 1 ? value : undefined
}

const nonEmptyList = <T>(items: T[] | undefined) => (items && items.length > 0 ? items : undefined)

function buildGroupRow(r: RowInput): GroupRow {
  return compact({
    id: newId(),
    type: r.type,
    label: trimSized(r.label) ?? '',
    instruction: trimSized(r.instruction) ?? '',
    stitchCount: r.stitchCount,
    repeat: cleanRepeat(r.repeat),
    stitchChange: r.stitchChange,
  })
}

function buildRows(rows: readonly RowInput[]): Row[] {
  let number = 0 // laufende Nummer für fehlende Labels (nur Reihen/Runden)
  return rows.map((r): Row => {
    const counted = r.type === undefined || r.type === 'row' || r.type === 'round'
    if (counted) number++
    const fallback = counted ? `R${number}` : ''
    return compact({
      ...buildGroupRow(r),
      label: trimSized(r.label) || fallback,
      rows: r.rows ? r.rows.map(buildGroupRow) : undefined,
    })
  })
}

function buildGauge(gauge: string | GaugeDetails | undefined): string | GaugeDetails | undefined {
  if (typeof gauge === 'string' || gauge === undefined) return clean(gauge)
  const g = compact({
    ...gauge,
    stitch: clean(gauge.stitch),
    hookSize: clean(gauge.hookSize),
    note: clean(gauge.note),
  })
  return Object.keys(g).length > 0 ? g : undefined
}

export function buildDraft(input: DraftInput): PatternDraft {
  const sections: Section[] = (input.sections ?? []).map((s) => ({
    ...compact({
      description: clean(s.description),
      notes: clean(s.notes),
      dimensions: s.dimensions && Object.keys(s.dimensions).length > 0 ? s.dimensions : undefined,
      repeat: cleanRepeat(s.repeat),
    }),
    id: newId(),
    title: s.title?.trim() ?? '',
    rows: buildRows(s.rows),
  }))
  const abbreviations =
    input.abbreviations && Object.keys(input.abbreviations).length > 0
      ? input.abbreviations
      : undefined
  const yarnAmount = input.yarnAmount && compact(input.yarnAmount)
  return compact({
    title: input.title.trim(),
    description: clean(input.description),
    category: clean(input.category),
    tags: normalizeTags(input.tags ?? []),
    difficulty: input.difficulty,
    hookSize: clean(input.hookSize),
    yarn: clean(input.yarn),
    yarnAmount: yarnAmount && Object.keys(yarnAmount).length > 0 ? yarnAmount : undefined,
    materials: (input.materials ?? []).map((m) => m.trim()).filter(Boolean),
    gauge: buildGauge(input.gauge),
    measurements: nonEmptyList(input.measurements),
    links: nonEmptyList(input.links),
    sizes: nonEmptyList(input.sizes),
    abbreviations,
    sections,
    notes: clean(input.notes),
    source: 'import' as const,
    progress: emptyProgress(),
  })
}

/** Grenzen des Datenspeichers als Importfehler (leer = alles in Ordnung). */
export function limitErrors(draft: PatternDraft): ImportError[] {
  return limitProblems(draft).map((p) => ({ path: p.path, message: p.message }))
}
