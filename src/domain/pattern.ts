import { z } from 'zod'
import { newId } from '@/lib/ids'

/** Längster Titel (die Regeln verlangen `size() < 200`). */
export const MAX_TITLE_LENGTH = 199

/** Grenzen, die auch `firestore.rules` prüft (beide Stellen gemeinsam ändern). */
export const MAX_TAGS = 50
export const MAX_MATERIALS = 100
export const MAX_SECTIONS = 200
/** Längster erlaubter Text für `description` und `notes` (Zeichen). */
export const MAX_TEXT_LENGTH = 99_999

export const difficultySchema = z.enum(['anfaenger', 'mittel', 'fortgeschritten'])
export type Difficulty = z.infer<typeof difficultySchema>

export const rowSchema = z.object({
  id: z.string().min(1),
  label: z.string(), // z. B. "R1", "Runde 3–5"
  instruction: z.string(),
  stitchCount: z.number().int().nonnegative().optional(),
  repeat: z.number().int().min(1).optional(), // Standard 1
})
export type Row = z.infer<typeof rowSchema>

export const sectionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  notes: z.string().optional(), // Markdown
  rows: z.array(rowSchema),
  repeat: z.number().int().min(1).optional(), // Durchgänge des ganzen Abschnitts, Standard 1 („Arme 2×“)
})
export type Section = z.infer<typeof sectionSchema>

export const progressStatusSchema = z.enum(['offen', 'in_arbeit', 'fertig'])
export type ProgressStatus = z.infer<typeof progressStatusSchema>

export const progressSchema = z.object({
  sectionId: z.string().optional(),
  rowId: z.string().optional(),
  repeatDone: z.number().int().nonnegative(),
  /** Aktueller Durchgang des aktuellen Abschnitts (ab 0); fehlt = 0. */
  sectionPass: z.number().int().nonnegative().optional(),
  /** Kurze Notizen je Reihe (Schlüssel: Reihen-ID). */
  rowNotes: z.record(z.string(), z.string()).optional(),
  doneRowIds: z.array(z.string()),
  freeCounter: z.number().int(),
  status: progressStatusSchema,
  /** Wie oft die Anleitung schon ganz gehäkelt wurde; fehlt = 0. */
  completedRuns: z.number().int().nonnegative().optional(),
  /** Wann der letzte Durchgang fertig wurde (ms seit 1970). */
  lastCompletedAt: z.number().optional(),
})
export type Progress = z.infer<typeof progressSchema>

/** Zeitstempel im Domänenmodell: Millisekunden seit 1970 (Umwandlung in P5). */
export const patternSchema = z.object({
  id: z.string().min(1),
  ownerId: z.string().min(1),
  title: z.string().trim().min(1, 'Der Titel darf nicht leer sein.'),
  description: z.string().optional(), // Markdown
  category: z.string().optional(),
  tags: z.array(z.string()),
  difficulty: difficultySchema.optional(),
  hookSize: z.string().optional(),
  yarn: z.string().optional(),
  materials: z.array(z.string()),
  gauge: z.string().optional(),
  abbreviations: z.record(z.string(), z.string()).optional(),
  sections: z.array(sectionSchema),
  notes: z.string().optional(), // Markdown
  coverImageId: z.string().optional(),
  coverThumb: z.string().optional(), // kleines Base64-Vorschaubild des Titelbildes (für die Liste)
  source: z.enum(['manual', 'import']),
  progress: progressSchema,
  createdAt: z.number(),
  updatedAt: z.number(),
  /** Gesetzt, wenn die Anleitung im Papierkorb liegt (ms seit 1970). */
  deletedAt: z.number().optional(),
})
export type Pattern = z.infer<typeof patternSchema>

/** Pattern ohne id, ownerId und Zeitstempel (für Editor und Import). */
export const patternDraftSchema = patternSchema.omit({
  id: true,
  ownerId: true,
  createdAt: true,
  updatedAt: true,
  deletedAt: true,
})
export type PatternDraft = z.infer<typeof patternDraftSchema>

export function emptyProgress(): Progress {
  return { repeatDone: 0, doneRowIds: [], freeCounter: 0, status: 'offen' }
}

export function createEmptyPattern(): PatternDraft {
  return {
    title: '',
    tags: [],
    materials: [],
    sections: [{ id: newId(), title: '', rows: [] }],
    source: 'manual',
    progress: emptyProgress(),
  }
}

/**
 * Tags: Kommas werden zu Leerzeichen (die URL trennt Tags an `,`), Leerraum zusammengefasst,
 * getrimmt, klein geschrieben, ohne Leereinträge und Duplikate (Reihenfolge bleibt).
 */
export function normalizeTags(tags: readonly string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const tag of tags) {
    const t = tag
      .replace(/[,\s]+/g, ' ')
      .trim()
      .toLowerCase()
    if (t && !seen.has(t)) {
      seen.add(t)
      result.push(t)
    }
  }
  return result
}

/** Anzahl der Reihen über alle Abschnitte (Wiederholungen zählen nicht mehrfach). */
export function countRows(pattern: Pick<PatternDraft, 'sections'>): number {
  return pattern.sections.reduce((sum, s) => sum + s.rows.length, 0)
}

/** Eine verletzte Grenze: `path` ist das Feld (`title`, `tags`, …), `message` der deutsche Text. */
export interface LimitProblem {
  path: 'title' | 'description' | 'notes' | 'tags' | 'materials' | 'sections'
  message: string
}

/**
 * Prüft die Grenzen, die auch `firestore.rules` erzwingt, damit Editor, Import und Backup vor dem Server
 * eine verständliche Meldung geben statt „Keine Berechtigung“. Der Titel zählt getrimmt.
 */
export function limitProblems(
  draft: Pick<PatternDraft, 'title' | 'description' | 'notes' | 'tags' | 'materials' | 'sections'>,
): LimitProblem[] {
  const problems: LimitProblem[] = []
  if (draft.title.trim().length > MAX_TITLE_LENGTH) {
    problems.push({
      path: 'title',
      message: `Der Titel ist zu lang (höchstens ${MAX_TITLE_LENGTH} Zeichen).`,
    })
  }
  const text = (path: 'description' | 'notes', label: string) => {
    if ((draft[path]?.length ?? 0) > MAX_TEXT_LENGTH) {
      problems.push({
        path,
        message: `${label} ist zu lang (höchstens ${MAX_TEXT_LENGTH.toLocaleString('de-DE')} Zeichen).`,
      })
    }
  }
  text('description', 'Die Beschreibung')
  text('notes', 'Die Notiz')
  const count = (path: 'tags' | 'materials' | 'sections', n: number, max: number, what: string) => {
    if (n > max) problems.push({ path, message: `Zu viele ${what} (höchstens ${max}).` })
  }
  count('tags', draft.tags.length, MAX_TAGS, 'Tags')
  count('materials', draft.materials.length, MAX_MATERIALS, 'Materialien')
  count('sections', draft.sections.length, MAX_SECTIONS, 'Abschnitte')
  return problems
}
