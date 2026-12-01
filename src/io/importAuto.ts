import type { PatternDraft } from '@/domain/pattern'
import { importJson } from './importJson'
import { importMarkdown } from './importMarkdown'
import type { ImportError, Result } from './result'
import { prepareText } from './text'

/** Wählt den Importer nach Dateiendung (`.json`, `.md`, `.markdown`) bzw. nach Inhalt (`{` → JSON). */
export function importAuto(fileName: string, text: string): Result<PatternDraft, ImportError[]> {
  const ext = /\.([^./\\]+)$/.exec(fileName.trim())?.[1]?.toLowerCase()
  if (ext === 'json') return importJson(text)
  if (ext === 'md' || ext === 'markdown') return importMarkdown(text)
  return prepareText(text).startsWith('{') ? importJson(text) : importMarkdown(text)
}
