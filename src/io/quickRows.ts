import type { Row } from '@/domain/pattern'
import { newId } from '@/lib/ids'
import { parseRowLine } from './importMarkdown'

const LIST_MARKER = /^\s*(?:[-*+]|\d+[.)])\s+/

/**
 * „Mehrere Reihen auf einmal einfügen“ im Editor: mehrere Zeilen im Markdown-Reihenformat (`R1: 6 fM (6)`, `x3` = Wiederholung)
 * → Reihen. Fehlende Labels werden ab `startIndex + 1` als `R<n>` vergeben; Leerzeilen entfallen.
 */
export function parseQuickRows(text: string, startIndex = 0): Row[] {
  const rows: Row[] = []
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(LIST_MARKER, '').trim()
    if (!line) continue
    const parsed = parseRowLine(line)
    if (!parsed.instruction) continue
    const row: Row = {
      id: newId(),
      label: parsed.label?.trim() || `R${startIndex + rows.length + 1}`,
      instruction: parsed.instruction,
    }
    if (parsed.stitchCount !== undefined) row.stitchCount = parsed.stitchCount
    if (parsed.repeat !== undefined && parsed.repeat > 1) row.repeat = parsed.repeat
    rows.push(row)
  }
  return rows
}
