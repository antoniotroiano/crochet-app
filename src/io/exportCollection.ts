import type { PatternDraft } from '@/domain/pattern'
import { patternToExportObject } from './exportJson'

export const COLLECTION_FORMAT = 'crochet-pattern-collection'

/** Alle Anleitungen in einer Datei (ohne ids, ownerId, progress, Bilder). */
export function exportCollection(patterns: readonly PatternDraft[]): string {
  const data = {
    format: COLLECTION_FORMAT,
    version: 1,
    patterns: patterns.map(patternToExportObject),
  }
  return JSON.stringify(data, null, 2) + '\n'
}
