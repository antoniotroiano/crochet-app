const TONES = [
  'bg-brand-100 text-brand-600 dark:bg-brand-900 dark:text-brand-300',
  'bg-accent-100 text-accent-600 dark:bg-accent-950 dark:text-accent-400',
  'bg-sand-100 text-sand-700 dark:bg-stone-800 dark:text-amber-300',
  'bg-dusk-100 text-dusk-700 dark:bg-stone-800 dark:text-sky-300',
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
