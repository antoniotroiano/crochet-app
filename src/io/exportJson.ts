import type { PatternDraft } from '@/domain/pattern'

const nonEmpty = <T>(a: readonly T[]) => (a.length > 0 ? [...a] : undefined)

/** Pattern als Importformat (ohne ids, ownerId, progress, Bilder, Zeitstempel). */
export function patternToExportObject(p: PatternDraft) {
  return {
    format: 'crochet-pattern' as const,
    version: 1 as const,
    title: p.title,
    description: p.description,
    category: p.category,
    tags: nonEmpty(p.tags),
    difficulty: p.difficulty,
    hookSize: p.hookSize,
    yarn: p.yarn,
    materials: nonEmpty(p.materials),
    gauge: p.gauge,
    abbreviations:
      p.abbreviations && Object.keys(p.abbreviations).length > 0 ? p.abbreviations : undefined,
    sections: p.sections.map((s) => ({
      title: s.title,
      notes: s.notes,
      repeat: s.repeat !== undefined && s.repeat > 1 ? s.repeat : undefined,
      rows: s.rows.map((r) => ({
        label: r.label,
        instruction: r.instruction,
        stitchCount: r.stitchCount,
        repeat: r.repeat !== undefined && r.repeat > 1 ? r.repeat : undefined,
      })),
    })),
    notes: p.notes,
  }
}

export function exportJson(pattern: PatternDraft): string {
  return JSON.stringify(patternToExportObject(pattern), null, 2) + '\n'
}
