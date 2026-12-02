import { newId } from '@/lib/ids'
import {
  normalizeTags,
  limitProblems,
  patternDraftSchema,
  type Pattern,
  type PatternDraft,
  type Row,
} from './pattern'
import { cleanProgress } from './progress'

/** Fehlermeldungen je Feldpfad, z. B. `title` oder `sections.0.rows.1.instruction`. */
export type DraftErrors = Record<string, string>

export function draftFromPattern(pattern: Pattern): PatternDraft {
  return patternDraftSchema.parse(pattern) // schneidet id, ownerId und Zeitstempel ab
}

/** Verschiebt ein Element um `delta` Stellen (neues Array; außerhalb des Bereichs: unverändert). */
export function moveItem<T>(items: readonly T[], index: number, delta: number): T[] {
  const target = index + delta
  if (index < 0 || index >= items.length || target < 0 || target >= items.length) return [...items]
  const copy = [...items]
  const [item] = copy.splice(index, 1)
  copy.splice(target, 0, item)
  return copy
}

/** Fügt `item` nach Position `index` ein. */
export function insertAfter<T>(items: readonly T[], index: number, item: T): T[] {
  const copy = [...items]
  copy.splice(index + 1, 0, item)
  return copy
}

export function duplicateRow(row: Row): Row {
  return { ...row, id: newId() }
}

export function emptyRow(index: number): Row {
  return { id: newId(), label: `R${index + 1}`, instruction: '' }
}

/** Eine Zeile des Abkürzungs-Editors; leere Schlüssel bleiben beim Tippen erhalten. */
export interface AbbreviationRow {
  id: string
  key: string
  value: string
}

export function abbreviationsToRows(
  abbreviations: Record<string, string> | undefined,
): AbbreviationRow[] {
  return Object.entries(abbreviations ?? {}).map(([key, value]) => ({ id: newId(), key, value }))
}

/** Zeilen → Wörterbuch: getrimmt, ohne leere Schlüssel (bei doppelten gewinnt die letzte Zeile); leer → undefined. */
export function rowsToAbbreviations(
  rows: readonly { key: string; value: string }[],
): Record<string, string> | undefined {
  const result: Record<string, string> = {}
  for (const { key, value } of rows) {
    const k = key.trim()
    if (k) result[k] = value.trim()
  }
  return Object.keys(result).length > 0 ? result : undefined
}

/** Positionen von Zeilen, die eine spätere Zeile mit demselben (getrimmten) Schlüssel überschreibt. */
export function overriddenAbbreviationRows(rows: readonly { key: string }[]): Set<number> {
  const lastIndex = new Map<string, number>()
  rows.forEach(({ key }, i) => {
    const k = key.trim()
    if (k) lastIndex.set(k, i)
  })
  const overridden = new Set<number>()
  rows.forEach(({ key }, i) => {
    const k = key.trim()
    if (k && lastIndex.get(k) !== i) overridden.add(i)
  })
  return overridden
}

const orUndefined = (s: string | undefined): string | undefined => s?.trim() || undefined
/** Text trimmen; Text pro Größe (nur per Import) bleibt unverändert. */
const trimText = <T extends string | Record<string, string>>(v: T): T =>
  (typeof v === 'string' ? v.trim() : v) as T

/** Bringt den Entwurf in Speicherform: getrimmt, leere Felder → undefined, Tags normalisiert, Fortschritt bereinigt. */
export function prepareForSave(draft: PatternDraft): PatternDraft {
  const sections = draft.sections.map((s) => ({
    ...s,
    title: s.title.trim(),
    description: orUndefined(s.description),
    notes: orUndefined(s.notes),
    rows: s.rows.map((r) => ({
      ...r,
      label: trimText(r.label),
      instruction: trimText(r.instruction),
    })),
  }))
  const base: PatternDraft = {
    ...draft,
    title: draft.title.trim(),
    description: orUndefined(draft.description),
    category: orUndefined(draft.category),
    hookSize: orUndefined(draft.hookSize),
    yarn: orUndefined(draft.yarn),
    gauge: typeof draft.gauge === 'string' ? orUndefined(draft.gauge) : draft.gauge,
    notes: orUndefined(draft.notes),
    tags: normalizeTags(draft.tags),
    materials: draft.materials.map((m) => m.trim()).filter(Boolean),
    abbreviations: rowsToAbbreviations(
      Object.entries(draft.abbreviations ?? {}).map(([key, value]) => ({ key, value })),
    ),
    sections,
  }
  return { ...base, progress: cleanProgress(base, draft.progress) }
}

/** Prüft den Entwurf; leeres Ergebnis = gültig. */
export function validateDraft(draft: PatternDraft): DraftErrors {
  const errors: DraftErrors = {}
  const title = draft.title.trim()
  if (!title) errors.title = 'Bitte gib einen Titel ein.'
  const prepared = prepareForSave(draft)
  for (const problem of limitProblems(prepared)) errors[problem.path] ??= problem.message
  draft.sections.forEach((s, si) =>
    s.rows.forEach((r, ri) => {
      if (r.type !== 'group' && typeof r.instruction === 'string' && !r.instruction.trim()) {
        errors[`sections.${si}.rows.${ri}.instruction`] = 'Bitte gib eine Anweisung ein.'
      }
    }),
  )
  const parsed = patternDraftSchema.safeParse(prepared)
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.')
      errors[key] ??= key === 'title' ? issue.message : 'Ungültiger Wert.'
    }
  }
  return errors
}
