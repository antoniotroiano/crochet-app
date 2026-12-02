import { z } from 'zod'
import type { GaugeDetails, PatternDraft, Sized } from '@/domain/pattern'
import { isPerSize, structureWarnings } from '@/domain/structure'
import { buildDraft, limitErrors, type DraftInput, type RowInput } from './build'
import { fail, ok, type ImportError, type Result } from './result'
import { difficultyIn, nn } from './shared'
import { extractJsonText } from './text'
import { formatPath, zodIssuesToImportErrors } from './zodErrors'

// ---------------------------------------------------------------- Version 1 (tolerant, unverändert)

const rowIn = z.object({
  label: nn(z.string()),
  instruction: z.string(),
  stitchCount: nn(z.number().int().min(0)),
  repeat: nn(z.number().int().min(1)),
})

const sectionIn = z.object({
  title: nn(z.string()),
  notes: nn(z.string()),
  repeat: nn(z.number().int().min(1)),
  rows: nn(z.array(rowIn)),
})

const patternIn = z.object({
  format: nn(z.literal('crochet-pattern')),
  version: nn(z.literal(1)),
  title: z.string().trim().min(1),
  description: nn(z.string()),
  category: nn(z.string()),
  tags: nn(z.array(z.string())),
  difficulty: nn(difficultyIn),
  hookSize: nn(z.string()),
  yarn: nn(z.string()),
  materials: nn(z.array(z.string())),
  gauge: nn(z.string()),
  abbreviations: nn(z.record(z.string(), z.string())),
  sections: nn(z.array(sectionIn)),
  notes: nn(z.string()),
})

function fromV1(p: z.infer<typeof patternIn>): DraftInput {
  return {
    title: p.title,
    description: p.description ?? undefined,
    category: p.category ?? undefined,
    tags: p.tags ?? undefined,
    difficulty: p.difficulty ?? undefined,
    hookSize: p.hookSize ?? undefined,
    yarn: p.yarn ?? undefined,
    materials: p.materials ?? undefined,
    gauge: p.gauge ?? undefined,
    abbreviations: p.abbreviations ?? undefined,
    notes: p.notes ?? undefined,
    sections: (p.sections ?? []).map((s) => ({
      title: s.title ?? undefined,
      notes: s.notes ?? undefined,
      repeat: s.repeat ?? undefined,
      rows: (s.rows ?? []).map((r) => ({
        label: r.label ?? undefined,
        instruction: r.instruction,
        stitchCount: r.stitchCount ?? undefined,
        repeat: r.repeat ?? undefined,
      })),
    })),
  }
}

// ---------------------------------------------------------------- Version 2 (streng)

/** Wert oder Objekt pro Größe; `check` prüft einen Einzelwert. Größen prüft `checkSizes`. */
function sized<T>(check: (v: unknown) => v is T, message: string) {
  return z.custom<Sized<T>>(
    (v) =>
      check(v) ||
      (typeof v === 'object' &&
        v !== null &&
        !Array.isArray(v) &&
        Object.keys(v).length > 0 &&
        Object.values(v).every(check)),
    { message },
  )
}
const isInt = (v: unknown): v is number => Number.isInteger(v)
const isNonNegInt = (v: unknown): v is number => isInt(v) && v >= 0
const isPosInt = (v: unknown): v is number => isInt(v) && v >= 1
const isNonNeg = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const isText = (v: unknown): v is string => typeof v === 'string'

const sizedInt = () => sized(isInt, 'muss ganze Zahl sein')
const sizedNonNegInt = () => sized(isNonNegInt, 'muss ganze Zahl ab 0 sein')
const sizedPosInt = () => sized(isPosInt, 'muss ganze Zahl ab 1 sein')
const sizedNonNeg = () => sized(isNonNeg, 'muss Zahl ab 0 sein')
const sizedText = () => sized(isText, 'muss Text sein')
const nonNeg = () => z.number().min(0)

const unitIn = z.enum(['cm', 'in'])

const rowFieldsIn = {
  type: z.enum(['row', 'round', 'step', 'group']).optional(),
  label: sizedText().optional(),
  instruction: sizedText().optional(),
  stitchCount: sizedNonNegInt().optional(),
  repeat: sizedPosInt().optional(),
  stitchChange: sizedInt().optional(),
}
/** `rows` ist bei allen Einträgen erlaubt, damit Fehler wie „verschachtelte Gruppe“ verständlich gemeldet werden. */
const groupRowIn = z.strictObject({ ...rowFieldsIn, rows: z.array(z.unknown()).optional() })
const rowIn2 = z.strictObject({ ...rowFieldsIn, rows: z.array(groupRowIn).optional() })

const dimensionsIn = z.strictObject({
  length: sizedNonNeg().optional(),
  width: sizedNonNeg().optional(),
  unit: unitIn.optional(),
})

const sectionIn2 = z.strictObject({
  title: z.string().optional(),
  description: z.string().optional(),
  notes: z.string().optional(),
  dimensions: dimensionsIn.optional(),
  repeat: sizedPosInt().optional(),
  rows: z.array(rowIn2).optional(),
})

const gaugeIn = z.strictObject({
  stitches: nonNeg().optional(),
  rows: nonNeg().optional(),
  width: nonNeg().optional(),
  height: nonNeg().optional(),
  unit: unitIn.optional(),
  stitch: z.string().optional(),
  hookSize: z.string().optional(),
  note: z.string().optional(),
})

const measurementIn = z.strictObject({
  name: z.string().trim().min(1),
  body: sizedNonNeg().optional(),
  finished: sizedNonNeg().optional(),
  unit: unitIn.optional(),
})

const yarnAmountIn = z.strictObject({
  weight: sizedNonNeg().optional(),
  unit: z.enum(['g', 'oz']).optional(),
  skeins: sizedNonNeg().optional(),
  skeinWeight: nonNeg().optional(),
  skeinLength: nonNeg().optional(),
  color: z.string().optional(),
  dyeLot: z.string().optional(),
  note: z.string().optional(),
})

const linkIn = z.strictObject({
  title: z.string().optional(),
  url: z
    .string()
    .trim()
    .regex(/^https?:\/\/\S+$/i, 'muss mit http:// oder https:// beginnen'),
})

const patternIn2 = z.strictObject({
  format: z.literal('crochet-pattern').optional(),
  version: z.literal(2),
  title: z.string().trim().min(1),
  description: z.string().optional(),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  difficulty: difficultyIn.optional(),
  hookSize: z.string().optional(),
  yarn: z.string().optional(),
  yarnAmount: yarnAmountIn.optional(),
  materials: z.array(z.string()).optional(),
  gauge: z.union([z.string(), z.record(z.string(), z.unknown())]).optional(),
  measurements: z.array(measurementIn).optional(),
  abbreviations: z.record(z.string(), z.string()).optional(),
  sizes: z.array(z.string().trim().min(1)).optional(),
  sections: z.array(sectionIn2).optional(),
  links: z.array(linkIn).optional(),
  notes: z.string().optional(),
})
type PatternIn2 = z.infer<typeof patternIn2>
type RowIn2 = z.infer<typeof rowIn2>

/** `null` gilt wie ein fehlendes Feld (KI-Ausgaben); entfernt solche Schlüssel rekursiv. */
function dropNulls(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(dropNulls)
  if (typeof value === 'object' && value !== null) {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([, v]) => v !== null)
        .map(([k, v]) => [k, dropNulls(v)]),
    )
  }
  return value
}

/** Regeln, die das Schema nicht ausdrücken kann (Größen, Art der Einträge, Gruppen). */
function checkV2(p: PatternIn2): ImportError[] {
  const errors: ImportError[] = []
  const err = (path: (string | number)[], message: string) =>
    errors.push({ path: formatPath(path), message })
  const sizes = p.sizes ?? []

  if (new Set(sizes).size !== sizes.length) err(['sizes'], 'Größen dürfen nicht doppelt vorkommen.')

  /** Objekt pro Größe nur mit `sizes`, und dann genau mit allen Größen. */
  const checkSizes = (value: unknown, path: (string | number)[]) => {
    if (!isPerSize(value as Sized<unknown>)) return
    if (sizes.length === 0) {
      err(path, 'Ein Objekt pro Größe ist nur mit „sizes“ erlaubt.')
      return
    }
    const keys = Object.keys(value as object)
    const unknown = keys.filter((k) => !sizes.includes(k))
    const missing = sizes.filter((s) => !keys.includes(s))
    if (unknown.length > 0) err(path, `Unbekannte Größe: ${unknown.join(', ')}.`)
    if (missing.length > 0) err(path, `Größe fehlt: ${missing.join(', ')}.`)
  }
  const checkFields = (o: object, fields: string[], path: (string | number)[]) => {
    for (const f of fields) checkSizes((o as Record<string, unknown>)[f], [...path, f])
  }

  if (p.gauge !== undefined && typeof p.gauge !== 'string') {
    const g = gaugeIn.safeParse(p.gauge)
    if (!g.success) {
      for (const e of zodIssuesToImportErrors(g.error)) {
        errors.push({ path: e.path ? `gauge.${e.path}` : 'gauge', message: e.message })
      }
    }
  }
  if (p.yarnAmount) checkFields(p.yarnAmount, ['weight', 'skeins'], ['yarnAmount'])
  p.measurements?.forEach((m, i) => checkFields(m, ['body', 'finished'], ['measurements', i]))

  const checkEntry = (
    r: RowIn2 | z.infer<typeof groupRowIn>,
    path: (string | number)[],
    inGroup: boolean,
  ) => {
    const type = r.type ?? 'row'
    checkFields(r, ['label', 'instruction', 'stitchCount', 'repeat', 'stitchChange'], path)
    if (type === 'step') {
      if (r.stitchCount !== undefined) err([...path, 'stitchCount'], 'Bei „step“ nicht erlaubt.')
      if (r.repeat !== undefined) err([...path, 'repeat'], 'Bei „step“ nicht erlaubt.')
    }
    if (type !== 'group' && r.instruction === undefined)
      err([...path, 'instruction'], 'Pflichtfeld fehlt.')
    if (!inGroup && r.stitchChange !== undefined) {
      err([...path, 'stitchChange'], 'Nur innerhalb einer Gruppe („type": "group“) erlaubt.')
    }
    if (inGroup && (type === 'step' || type === 'group')) {
      err([...path, 'type'], 'In einer Gruppe sind nur „row“ und „round“ erlaubt.')
    }
    if (inGroup && r.rows !== undefined && type !== 'group') {
      err([...path, 'rows'], 'Nur bei „type": "group“ erlaubt.')
    }
    if (!inGroup && type !== 'group' && r.rows !== undefined) {
      err([...path, 'rows'], 'Nur bei „type": "group“ erlaubt.')
    }
    if (!inGroup && type === 'group') {
      if (!r.rows || r.rows.length === 0)
        err([...path, 'rows'], 'Eine Gruppe braucht mindestens eine Reihe.')
      ;(r as RowIn2).rows?.forEach((c, ci) => checkEntry(c, [...path, 'rows', ci], true))
    }
  }

  p.sections?.forEach((s, si) => {
    const path = ['sections', si]
    checkSizes(s.repeat, [...path, 'repeat'])
    if (s.dimensions) checkFields(s.dimensions, ['length', 'width'], [...path, 'dimensions'])
    s.rows?.forEach((r, ri) => checkEntry(r, [...path, 'rows', ri], false))
  })
  return errors
}

function toRowInput(r: RowIn2 | z.infer<typeof groupRowIn>): RowInput {
  return {
    type: r.type,
    label: r.label,
    instruction: r.instruction,
    stitchCount: r.stitchCount,
    repeat: r.repeat,
    stitchChange: r.stitchChange,
    rows: r.type === 'group' ? (r as RowIn2).rows?.map(toRowInput) : undefined,
  }
}

function fromV2(p: PatternIn2): DraftInput {
  return {
    ...p,
    gauge: p.gauge as string | GaugeDetails | undefined,
    sections: (p.sections ?? []).map((s) => ({ ...s, rows: (s.rows ?? []).map(toRowInput) })),
  }
}

// ---------------------------------------------------------------- Einlesen

export function importJson(text: string): Result<PatternDraft, ImportError[]> {
  let data: unknown
  try {
    data = JSON.parse(extractJsonText(text))
  } catch (e) {
    const detail = e instanceof Error ? ` (${e.message})` : ''
    return fail([{ path: '', message: `Das ist kein gültiges JSON${detail}.` }])
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    return fail([{ path: '', message: 'Die Datei muss ein JSON-Objekt enthalten.' }])
  }

  const version = (data as { version?: unknown }).version
  if (version !== undefined && version !== null && version !== 1 && version !== 2) {
    return fail([{ path: 'version', message: 'Ungültiger Wert (erlaubt: 1, 2).' }])
  }
  let input: DraftInput
  if (version === 2) {
    const parsed = patternIn2.safeParse(dropNulls(data))
    if (!parsed.success) return fail(zodIssuesToImportErrors(parsed.error))
    const problems = checkV2(parsed.data)
    if (problems.length > 0) return fail(problems)
    input = fromV2(parsed.data)
  } else {
    const parsed = patternIn.safeParse(data)
    if (!parsed.success) return fail(zodIssuesToImportErrors(parsed.error))
    input = fromV1(parsed.data)
  }

  const draft = buildDraft(input)
  const problems = limitErrors(draft)
  return problems.length > 0 ? fail(problems) : ok(draft, structureWarnings(draft))
}
