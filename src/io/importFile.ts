import type { PatternDraft } from '@/domain/pattern'
import { COLLECTION_FORMAT } from './exportCollection'
import { importAuto } from './importAuto'
import { importJson } from './importJson'
import { fail, type ImportError, type Result } from './result'
import { extractJsonText } from './text'

/** Ein eingelesener Eintrag; `label` benennt ihn bei Sammlungen (z. B. „Eintrag 2“). */
export interface ImportItem {
  label?: string
  result: Result<PatternDraft, ImportError[]>
}

function parseCollection(text: string): unknown {
  const t = extractJsonText(text)
  if (!t.startsWith('{')) return undefined
  try {
    const data: unknown = JSON.parse(t)
    return typeof data === 'object' &&
      data !== null &&
      'format' in data &&
      data.format === COLLECTION_FORMAT
      ? data
      : undefined
  } catch {
    return undefined
  }
}

/**
 * Wie `importAuto`, erkennt aber zusätzlich Sammlungsdateien (`crochet-pattern-collection`)
 * und liefert dann einen Eintrag je Anleitung (ungültige Einträge stören die anderen nicht).
 */
export function importFile(fileName: string, text: string): ImportItem[] {
  const collection = parseCollection(text)
  if (collection === undefined) return [{ result: importAuto(fileName, text) }]

  const bad = (message: string): ImportItem[] => [{ result: fail([{ path: 'patterns', message }]) }]
  const c = collection as { version?: unknown; patterns?: unknown }
  if (c.version !== undefined && c.version !== 1) {
    return bad('Diese Sammlungsversion wird nicht unterstützt (erwartet: 1).')
  }
  if (!Array.isArray(c.patterns)) return bad('„patterns“ muss eine Liste von Anleitungen sein.')
  if (c.patterns.length === 0) return bad('Die Sammlung enthält keine Anleitungen.')

  return c.patterns.map((entry: unknown, i): ImportItem => {
    const result = importJson(JSON.stringify(entry))
    return {
      label: `Eintrag ${i + 1}`,
      result: result.ok
        ? result
        : fail(
            result.error.map((e) => ({
              path: e.path ? `patterns[${i}].${e.path}` : `patterns[${i}]`,
              message: e.message,
            })),
          ),
    }
  })
}
