import type { Pattern, ProgressStatus } from './pattern'

export type SortKey = 'updated' | 'title'

/** Kleinschreibung und ohne Akzente/Diakritika („Häkeln“ → „hakeln“). */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim()
}

type Searchable = Pick<Pattern, 'title' | 'description' | 'tags' | 'category' | 'yarn'>

function haystack(p: Searchable): string {
  return normalizeText(
    [p.title, p.description, p.category, p.yarn, ...p.tags].filter(Boolean).join('\n'),
  )
}

/**
 * Filtert Anleitungen: jedes Wort der Suche muss vorkommen (UND), alle gewählten Tags
 * müssen enthalten sein (UND), Status optional.
 */
export function filterPatterns<
  T extends Searchable & { progress: Pick<Pattern['progress'], 'status'> },
>(
  patterns: readonly T[],
  query: string,
  tags: readonly string[] = [],
  status?: ProgressStatus,
): T[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean)
  const wantedTags = tags.map(normalizeText)
  return patterns.filter((p) => {
    if (status && p.progress.status !== status) return false
    if (wantedTags.length > 0) {
      const own = p.tags.map(normalizeText)
      if (!wantedTags.every((t) => own.includes(t))) return false
    }
    if (words.length === 0) return true
    const text = haystack(p)
    return words.every((w) => text.includes(w))
  })
}

export function sortPatterns<T extends Pick<Pattern, 'title' | 'updatedAt'>>(
  patterns: readonly T[],
  key: SortKey,
): T[] {
  const copy = [...patterns]
  if (key === 'title') copy.sort((a, b) => a.title.localeCompare(b.title, 'de'))
  else copy.sort((a, b) => b.updatedAt - a.updatedAt)
  return copy
}

/** Alle vorkommenden Tags, alphabetisch, ohne Duplikate. */
export function collectTags(patterns: readonly Pick<Pattern, 'tags'>[]): string[] {
  return [...new Set(patterns.flatMap((p) => p.tags))].sort((a, b) => a.localeCompare(b, 'de'))
}
