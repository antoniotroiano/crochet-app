import { newId } from '@/lib/ids'
import {
  normalizeTags,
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

const orUndefined = (s: string | undefined): string | undefined => s?.trim() || undefined

/** Bringt den Entwurf in Speicherform: getrimmt, leere Felder → undefined, Tags normalisiert, Fortschritt bereinigt. */
export function prepareForSave(draft: PatternDraft): PatternDraft {
  const sections = draft.sections.map((s) => ({
    ...s,
    title: s.title.trim(),
    notes: orUndefined(s.notes),
    rows: s.rows.map((r) => ({ ...r, label: r.label.trim(), instruction: r.instruction.trim() })),
  }))
  const base: PatternDraft = {
    ...draft,
    title: draft.title.trim(),
    description: orUndefined(draft.description),
    category: orUndefined(draft.category),
    hookSize: orUndefined(draft.hookSize),
    yarn: orUndefined(draft.yarn),
    gauge: orUndefined(draft.gauge),
    notes: orUndefined(draft.notes),
    tags: normalizeTags(draft.tags),
    materials: draft.materials.map((m) => m.trim()).filter(Boolean),
    sections,
  }
  return { ...base, progress: cleanProgress(base, draft.progress) }
}

/** Prüft den Entwurf; leeres Ergebnis = gültig. */
export function validateDraft(draft: PatternDraft): DraftErrors {
  const errors: DraftErrors = {}
  const title = draft.title.trim()
  if (!title) errors.title = 'Bitte gib einen Titel ein.'
  else if (title.length >= 200) errors.title = 'Der Titel ist zu lang (höchstens 199 Zeichen).'
  draft.sections.forEach((s, si) =>
    s.rows.forEach((r, ri) => {
      if (!r.instruction.trim()) {
        errors[`sections.${si}.rows.${ri}.instruction`] = 'Bitte gib eine Anweisung ein.'
      }
    }),
  )
  const parsed = patternDraftSchema.safeParse(prepareForSave(draft))
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.')
      errors[key] ??= key === 'title' ? issue.message : 'Ungültiger Wert.'
    }
  }
  return errors
}
