const TONES = [
  'bg-accent-100 text-accent-600 dark:bg-accent-950 dark:text-accent-400',
  'bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-400',
  'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400',
  'bg-sky-100 text-sky-600 dark:bg-sky-950 dark:text-sky-400',
  'bg-violet-100 text-violet-500 dark:bg-violet-950 dark:text-violet-400',
]
const NONE = 'bg-stone-100 text-stone-400 dark:bg-stone-800 dark:text-stone-500'

/** Stabile Farbfläche je Kategorie (gleiche Kategorie → gleiche Farbe); ohne Kategorie neutral. */
export function categoryTone(category?: string): string {
  const key = category?.trim().toLowerCase()
  if (!key) return NONE
  let hash = 0
  for (const ch of key) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0
  return TONES[hash % TONES.length]
}
