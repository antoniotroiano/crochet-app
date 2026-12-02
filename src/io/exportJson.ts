import type { GroupRow, PatternDraft, Row, Sized } from '@/domain/pattern'
import { isPerSize } from '@/domain/structure'

const nonEmpty = <T>(a: readonly T[] | undefined) => (a && a.length > 0 ? [...a] : undefined)

/** Wiederholung 1 ist Standard und wird nicht geschrieben. */
const repeatOut = (r: Sized<number> | undefined) =>
  r === undefined || (!isPerSize(r) && r <= 1) ? undefined : r

function groupRowOut(r: GroupRow) {
  return {
    type: r.type,
    label: r.label === '' ? undefined : r.label,
    instruction: r.instruction,
    stitchCount: r.stitchCount,
    repeat: repeatOut(r.repeat),
    stitchChange: r.stitchChange,
  }
}

function rowOut(r: Row) {
  const base = groupRowOut(r)
  return {
    ...base,
    // Gruppen ohne Text und Schritte ohne Label: leere Werte weglassen
    instruction: r.type === 'group' && r.instruction === '' ? undefined : base.instruction,
    rows: r.rows?.map(groupRowOut),
  }
}

/** Pattern als Importformat Version 2 (ohne ids, ownerId, progress, Bilder, Zeitstempel). */
export function patternToExportObject(p: PatternDraft) {
  return {
    format: 'crochet-pattern' as const,
    version: 2 as const,
    title: p.title,
    description: p.description,
    category: p.category,
    tags: nonEmpty(p.tags),
    difficulty: p.difficulty,
    hookSize: p.hookSize,
    yarn: p.yarn,
    yarnAmount: p.yarnAmount,
    gauge: p.gauge,
    sizes: nonEmpty(p.sizes),
    measurements: nonEmpty(p.measurements),
    materials: nonEmpty(p.materials),
    abbreviations:
      p.abbreviations && Object.keys(p.abbreviations).length > 0 ? p.abbreviations : undefined,
    sections: p.sections.map((s) => ({
      title: s.title,
      description: s.description,
      dimensions: s.dimensions,
      notes: s.notes,
      repeat: repeatOut(s.repeat),
      rows: s.rows.map(rowOut),
    })),
    links: nonEmpty(p.links),
    notes: p.notes,
  }
}

export function exportJson(pattern: PatternDraft): string {
  return JSON.stringify(patternToExportObject(pattern), null, 2) + '\n'
}
