import {
  emptyProgress,
  type Difficulty,
  type PatternDraft,
  type Row,
  type Section,
} from '@/domain/pattern'
import { limitProblems, normalizeTags } from '@/domain/pattern'
import { newId } from '@/lib/ids'
import type { ImportError } from './result'

/** Zwischenformat der Importer (noch ohne IDs und Standardwerte). */
export interface RowInput {
  label?: string
  instruction: string
  stitchCount?: number
  repeat?: number
}
export interface SectionInput {
  title?: string
  notes?: string
  repeat?: number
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
  materials?: string[]
  gauge?: string
  abbreviations?: Record<string, string>
  sections?: SectionInput[]
  notes?: string
}

/** Entfernt Schlüssel mit Wert `undefined`. */
function compact<T extends object>(o: T): T {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T
}

/** Getrimmter Text; leer → undefined. */
export function clean(s: string | null | undefined): string | undefined {
  const t = s?.trim()
  return t ? t : undefined
}

export function buildDraft(input: DraftInput): PatternDraft {
  const sections: Section[] = (input.sections ?? []).map((s) => ({
    ...compact({
      notes: clean(s.notes),
      repeat: s.repeat !== undefined && s.repeat > 1 ? s.repeat : undefined,
    }),
    id: newId(),
    title: s.title?.trim() ?? '',
    rows: s.rows.map((r, i): Row => {
      const repeat = r.repeat !== undefined && r.repeat > 1 ? r.repeat : undefined
      return compact({
        id: newId(),
        label: clean(r.label) ?? `R${i + 1}`,
        instruction: r.instruction.trim(),
        stitchCount: r.stitchCount,
        repeat,
      })
    }),
  }))
  const abbreviations =
    input.abbreviations && Object.keys(input.abbreviations).length > 0
      ? input.abbreviations
      : undefined
  return compact({
    title: input.title.trim(),
    description: clean(input.description),
    category: clean(input.category),
    tags: normalizeTags(input.tags ?? []),
    difficulty: input.difficulty,
    hookSize: clean(input.hookSize),
    yarn: clean(input.yarn),
    materials: (input.materials ?? []).map((m) => m.trim()).filter(Boolean),
    gauge: clean(input.gauge),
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
