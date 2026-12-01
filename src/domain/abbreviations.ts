export interface TextPart {
  text: string
  /** Gesetzt, wenn dieses Stück eine bekannte Abkürzung ist (Schlüssel im Wörterbuch). */
  abbreviation?: string
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Zerlegt eine Anweisung in Text und bekannte Abkürzungen („6 fM in Fadenring“ → „6 “, **fM**, „ in Fadenring“).
 * Es zählt nur ein ganzes Wort (Groß-/Kleinschreibung beachtet); längere Schlüssel gehen vor („fM“ vor „M“).
 */
export function splitAbbreviations(
  text: string,
  abbreviations: Record<string, string> | undefined,
): TextPart[] {
  const keys = Object.keys(abbreviations ?? {})
    .filter((k) => k.trim() !== '')
    .sort((a, b) => b.length - a.length)
  if (keys.length === 0 || text === '') return [{ text }]
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(${keys.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
    'gu',
  )
  const parts: TextPart[] = []
  let last = 0
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) })
    parts.push({ text: match[0], abbreviation: match[0] })
    last = match.index + match[0].length
  }
  if (last < text.length) parts.push({ text: text.slice(last) })
  return parts
}
