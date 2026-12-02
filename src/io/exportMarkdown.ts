import { formatSized, gaugeText } from '@/domain/format'
import type { GroupRow, PatternDraft, Row, Sized } from '@/domain/pattern'
import { isPerSize } from '@/domain/structure'

const RESERVED = new Set(['true', 'false', 'null', 'yes', 'no', 'on', 'off', 'y', 'n'])
const PLAIN = /^\p{L}[\p{L}\p{N} .\-–_()/+]*$/u

/** YAML-Skalar: einfach, wenn sicher, sonst in doppelten Anführungszeichen. */
function yamlStr(value: string): string {
  const v = value.replace(/\s*\n\s*/g, ' ').trim()
  return PLAIN.test(v) && !RESERVED.has(v.toLowerCase()) ? v : JSON.stringify(v)
}

const yamlList = (items: readonly string[]) => `[${items.map(yamlStr).join(', ')}]`

const isRepeated = (r: Sized<number> | undefined) => r !== undefined && (isPerSize(r) || r > 1)

/**
 * Eine Reihe als Listenzeile. Das Markdown-Format kennt keine Größen, Gruppen und Schritte:
 * Werte pro Größe stehen als „54/60/66“ da, Gruppen als Zeile mit eingerückten Reihen.
 */
function rowLine(r: Row | GroupRow, sizes: readonly string[] | undefined, indent = ''): string {
  const label = formatSized(r.label, sizes).trim()
  const text = formatSized(r.instruction, sizes)
    .replace(/\s*\n\s*/g, ' ')
    .trim()
  let line = `${indent}- ${label ? `${label}: ` : ''}${text}`
  if (r.stitchChange !== undefined) {
    const change = formatSized(r.stitchChange, sizes)
    line += ` (${change.startsWith('-') ? change : `+${change}`} M)`
  } else if (r.stitchCount !== undefined) line += ` (${formatSized(r.stitchCount, sizes)})`
  if (isRepeated(r.repeat)) line += ` x${formatSized(r.repeat, sizes)}`
  const children = 'rows' in r ? (r.rows ?? []) : []
  return [line, ...children.map((c) => rowLine(c, sizes, `${indent}  `))].join('\n')
}

/** Pattern als Markdown-Importformat (ohne ids, ownerId, progress, Bilder). */
export function exportMarkdown(p: PatternDraft): string {
  const fmLines: string[] = [`title: ${yamlStr(p.title)}`]
  if (p.category) fmLines.push(`category: ${yamlStr(p.category)}`)
  if (p.tags.length > 0) fmLines.push(`tags: ${yamlList(p.tags)}`)
  if (p.difficulty) fmLines.push(`difficulty: ${p.difficulty}`)
  if (p.hookSize) fmLines.push(`hookSize: ${yamlStr(p.hookSize)}`)
  if (p.yarn) fmLines.push(`yarn: ${yamlStr(p.yarn)}`)
  if (p.materials.length > 0) fmLines.push(`materials: ${yamlList(p.materials)}`)
  if (p.gauge) fmLines.push(`gauge: ${yamlStr(gaugeText(p.gauge))}`)
  const abbr = Object.entries(p.abbreviations ?? {})
  if (abbr.length > 0) {
    fmLines.push('abbreviations:')
    for (const [k, v] of abbr) fmLines.push(`  ${yamlStr(k)}: ${yamlStr(v)}`)
  }

  const blocks: string[] = [`---\n${fmLines.join('\n')}\n---`]
  if (p.description?.trim()) blocks.push(p.description.trim())
  for (const s of p.sections) {
    const times = isRepeated(s.repeat) ? ` x${formatSized(s.repeat, p.sizes)}` : ''
    const parts = [`## ${s.title.trim() || 'Abschnitt'}${times}`]
    if (s.description?.trim()) parts.push(s.description.trim())
    if (s.notes?.trim()) parts.push(s.notes.trim())
    if (s.rows.length > 0) parts.push(s.rows.map((r) => rowLine(r, p.sizes)).join('\n'))
    blocks.push(parts.join('\n\n'))
  }
  if (p.notes?.trim()) blocks.push(`## Notizen\n\n${p.notes.trim()}`)
  return blocks.join('\n\n') + '\n'
}
