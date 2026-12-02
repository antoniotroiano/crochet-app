import { z } from 'zod'
import { newId } from '@/lib/ids'

/** Längster Titel (die Regeln verlangen `size() < 200`). */
export const MAX_TITLE_LENGTH = 199

/** Grenzen, die auch `firestore.rules` prüft (beide Stellen gemeinsam ändern). */
export const MAX_TAGS = 50
export const MAX_MATERIALS = 100
export const MAX_SECTIONS = 200
export const MAX_MEASUREMENTS = 100
export const MAX_LINKS = 50
export const MAX_SIZES = 20
/** Längster erlaubter Text für `description` und `notes` (Zeichen). */
export const MAX_TEXT_LENGTH = 99_999

export const difficultySchema = z.enum(['anfaenger', 'mittel', 'fortgeschritten'])
export type Difficulty = z.infer<typeof difficultySchema>

/** Wert, der bei mehreren Größen (`sizes`) auch ein Objekt pro Größe sein darf, z. B. `{ "S": 54, "M": 60 }`. */
export const sizedSchema = <T extends z.ZodType>(value: T) =>
  z.union([value, z.record(z.string(), value)])
export type Sized<T> = T | Record<string, T>

export const unitSchema = z.enum(['cm', 'in'])
export type Unit = z.infer<typeof unitSchema>

/** Art eines Eintrags in `rows`; fehlt = `row`. */
export const rowTypeSchema = z.enum(['row', 'round', 'step', 'group'])
export type RowType = z.infer<typeof rowTypeSchema>

const rowFields = {
  id: z.string().min(1),
  label: sizedSchema(z.string()), // z. B. "R1", "Runde 3–5"
  instruction: sizedSchema(z.string()),
  type: rowTypeSchema.optional(),
  stitchCount: sizedSchema(z.number().int().nonnegative()).optional(),
  repeat: sizedSchema(z.number().int().min(1)).optional(), // Standard 1
  /** Änderung der Maschenzahl gegenüber der vorigen Reihe (nur in Gruppen). */
  stitchChange: sizedSchema(z.number().int()).optional(),
}

/** Reihe innerhalb einer Wiederholungsgruppe (keine verschachtelten Gruppen). */
export const groupRowSchema = z.object(rowFields)
export type GroupRow = z.infer<typeof groupRowSchema>

export const rowSchema = z.object({
  ...rowFields,
  /** Nur bei `type: "group"`: die Reihen eines Durchgangs. */
  rows: z.array(groupRowSchema).optional(),
})
export type Row = z.infer<typeof rowSchema>

export const dimensionsSchema = z.object({
  length: sizedSchema(z.number().nonnegative()).optional(),
  width: sizedSchema(z.number().nonnegative()).optional(),
  unit: unitSchema.optional(),
})
export type Dimensions = z.infer<typeof dimensionsSchema>

export const sectionSchema = z.object({
  id: z.string().min(1),
  title: z.string(),
  /** Markdown, steht über den Reihen. */
  description: z.string().optional(),
  notes: z.string().optional(), // Markdown
  dimensions: dimensionsSchema.optional(),
  rows: z.array(rowSchema),
  repeat: sizedSchema(z.number().int().min(1)).optional(), // Durchgänge des ganzen Abschnitts, Standard 1 („Arme 2×“)
})
export type Section = z.infer<typeof sectionSchema>

export const gaugeDetailsSchema = z.object({
  stitches: z.number().nonnegative().optional(),
  rows: z.number().nonnegative().optional(),
  width: z.number().nonnegative().optional(),
  height: z.number().nonnegative().optional(),
  unit: unitSchema.optional(),
  stitch: z.string().optional(),
  hookSize: z.string().optional(),
  note: z.string().optional(),
})
export type GaugeDetails = z.infer<typeof gaugeDetailsSchema>

export const measurementSchema = z.object({
  name: z.string(),
  /** Körpermaß */
  body: sizedSchema(z.number().nonnegative()).optional(),
  /** Fertigmaß */
  finished: sizedSchema(z.number().nonnegative()).optional(),
  unit: unitSchema.optional(),
})
export type Measurement = z.infer<typeof measurementSchema>

export const yarnAmountSchema = z.object({
  weight: sizedSchema(z.number().nonnegative()).optional(),
  unit: z.enum(['g', 'oz']).optional(),
  skeins: sizedSchema(z.number().nonnegative()).optional(),
  skeinWeight: z.number().nonnegative().optional(),
  skeinLength: z.number().nonnegative().optional(),
  color: z.string().optional(),
  dyeLot: z.string().optional(),
  note: z.string().optional(),
})
export type YarnAmount = z.infer<typeof yarnAmountSchema>

/** Nur http(s)-Adressen (andere Schemata wie `javascript:` werden nie als Link angezeigt). */
export const linkUrlSchema = z
  .string()
  .trim()
  .regex(/^https?:\/\/\S+$/i, 'Muss mit http:// oder https:// beginnen.')

export const linkSchema = z.object({
  title: z.string().optional(),
  url: linkUrlSchema,
})
export type Link = z.infer<typeof linkSchema>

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
  /** Gewählte Größe (nur bei Anleitungen mit `sizes`). */
  size: z.string().optional(),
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
  /** Text (Version 1, Editor) oder strukturierte Maschenprobe (Version 2). */
  gauge: z.union([z.string(), gaugeDetailsSchema]).optional(),
  yarnAmount: yarnAmountSchema.optional(),
  measurements: z.array(measurementSchema).optional(),
  links: z.array(linkSchema).optional(),
  /** Größen, z. B. `["S", "M", "L"]`; dann dürfen viele Zahlen ein Objekt pro Größe sein. */
  sizes: z.array(z.string()).optional(),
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

/** Anzahl der Einträge über alle Abschnitte (Wiederholungen zählen nicht mehrfach, Gruppen als einer). */
export function countRows(pattern: Pick<PatternDraft, 'sections'>): number {
  return pattern.sections.reduce((sum, s) => sum + s.rows.length, 0)
}

/** Anzahl der Arbeitsschritte (`type: "step"`) über alle Abschnitte. */
export function countSteps(pattern: Pick<PatternDraft, 'sections'>): number {
  return pattern.sections.reduce(
    (sum, s) => sum + s.rows.filter((r) => r.type === 'step').length,
    0,
  )
}

/** „16 Reihe(n), 14 Arbeitsschritt(e)“ – Schritte nur, wenn es welche gibt. */
export function rowSummary(pattern: Pick<PatternDraft, 'sections'>): string {
  const steps = countSteps(pattern)
  const rows = `${countRows(pattern) - steps} Reihe(n)`
  return steps > 0 ? `${rows}, ${steps} Arbeitsschritt(e)` : rows
}

/** Eine verletzte Grenze: `path` ist das Feld (`title`, `tags`, …), `message` der deutsche Text. */
export interface LimitProblem {
  path:
    | 'title'
    | 'description'
    | 'notes'
    | 'tags'
    | 'materials'
    | 'sections'
    | 'measurements'
    | 'links'
    | 'sizes'
  message: string
}

/**
 * Prüft die Grenzen, die auch `firestore.rules` erzwingt, damit Editor, Import und Backup vor dem Server
 * eine verständliche Meldung geben statt „Keine Berechtigung“. Der Titel zählt getrimmt.
 */
export function limitProblems(
  draft: Pick<PatternDraft, 'title' | 'description' | 'notes' | 'tags' | 'materials' | 'sections'> &
    Partial<Pick<PatternDraft, 'measurements' | 'links' | 'sizes'>>,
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
  const count = (path: LimitProblem['path'], n: number, max: number, what: string) => {
    if (n > max) problems.push({ path, message: `Zu viele ${what} (höchstens ${max}).` })
  }
  count('tags', draft.tags.length, MAX_TAGS, 'Tags')
  count('materials', draft.materials.length, MAX_MATERIALS, 'Materialien')
  count('sections', draft.sections.length, MAX_SECTIONS, 'Abschnitte')
  count('measurements', draft.measurements?.length ?? 0, MAX_MEASUREMENTS, 'Maße')
  count('links', draft.links?.length ?? 0, MAX_LINKS, 'Links')
  count('sizes', draft.sizes?.length ?? 0, MAX_SIZES, 'Größen')
  return problems
}
