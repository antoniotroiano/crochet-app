import { createElement, type HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li'
  /** `false` für Karten, deren Inhalt bis an den Rand reicht (Bilder, Links). */
  padded?: boolean
}

/** Flächen-Baustein: Rahmen, weißer Grund, Dark-Variante. */
export default function Card({ as = 'div', padded = true, className = '', ...rest }: Props) {
  return createElement(as, {
    className:
      `rounded-xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-900 ${padded ? 'p-4' : ''} ${className}`.trim(),
    ...rest,
  })
}
