import { createElement, type HTMLAttributes } from 'react'

interface Props extends HTMLAttributes<HTMLElement> {
  as?: 'div' | 'section' | 'article' | 'li'
  /** `false` für Karten, deren Inhalt bis an den Rand reicht (Bilder, Links). */
  padded?: boolean
}

/** Flächen-Baustein: weißer Grund, weicher Schatten statt Rahmen, große Rundung. */
export default function Card({ as = 'div', padded = true, className = '', ...rest }: Props) {
  return createElement(as, {
    className:
      `rounded-3xl bg-white shadow-soft ring-1 ring-stone-900/5 dark:bg-stone-900 dark:shadow-none dark:ring-1 dark:ring-stone-800 ${padded ? 'p-5' : ''} ${className}`.trim(),
    ...rest,
  })
}
