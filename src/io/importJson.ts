import { z } from 'zod'
import type { PatternDraft } from '@/domain/pattern'
import { buildDraft, limitErrors } from './build'
import { fail, ok, type ImportError, type Result } from './result'
import { difficultyIn, nn } from './shared'
import { extractJsonText } from './text'
import { zodIssuesToImportErrors } from './zodErrors'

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
  const parsed = patternIn.safeParse(data)
  if (!parsed.success) return fail(zodIssuesToImportErrors(parsed.error))
  const p = parsed.data
  const draft = buildDraft({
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
  })
  const problems = limitErrors(draft)
  return problems.length > 0 ? fail(problems) : ok(draft)
}
