import type { ReactNode } from 'react'

export type TileTone = 'brand' | 'accent' | 'sand' | 'dusk'

const TONE: Record<TileTone, string> = {
  brand: 'bg-brand-100 text-brand-700 dark:bg-brand-900 dark:text-brand-200',
  accent: 'bg-accent-100 text-accent-700 dark:bg-accent-900 dark:text-accent-200',
  sand: 'bg-sand-100 text-sand-700 dark:bg-stone-800 dark:text-amber-200',
  dusk: 'bg-dusk-100 text-dusk-700 dark:bg-stone-800 dark:text-sky-200',
}

/** Gedämpfte, getönte Kachel um ein Symbol; rein dekorativ (Symbol bekommt `aria-hidden`). */
export function IconTile({
  tone = 'brand',
  size = 'md',
  className = '',
  children,
}: {
  tone?: TileTone
  size?: 'sm' | 'md'
  className?: string
  children: ReactNode
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-2xl ${
        size === 'sm' ? 'size-9' : 'size-11'
      } ${TONE[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
