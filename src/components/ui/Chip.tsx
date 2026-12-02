import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type ChipTone = 'neutral' | 'brand' | 'outline' | 'amber' | 'emerald' | 'red'

const TONE: Record<ChipTone, string> = {
  neutral: 'bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300',
  brand: 'bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200',
  /** Für Chips direkt auf dem Papiergrund (dort ist `brand` zu blass). */
  outline:
    'bg-white text-brand-800 ring-1 ring-brand-200 dark:bg-stone-900 dark:text-brand-200 dark:ring-brand-800',
  amber: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200',
  emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200',
  red: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
}

/** Kleine Marke (Status, Tag). */
export function Chip({
  tone = 'brand',
  className = '',
  children,
}: {
  tone?: ChipTone
  className?: string
  children: ReactNode
}) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONE[tone]} ${className}`}>
      {children}
    </span>
  )
}

/** Umschaltbarer Filter-Chip (≥ 44 px hoch). */
export function ToggleChip({
  pressed,
  className = '',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { pressed: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={`inline-flex min-h-11 shrink-0 items-center rounded-full border px-3 text-sm transition-colors duration-150 ${
        pressed
          ? 'border-brand-600 bg-brand-600 text-white'
          : 'border-stone-300 bg-white text-stone-700 shadow-soft hover:bg-stone-50 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800'
      } ${className}`}
      {...rest}
    />
  )
}
