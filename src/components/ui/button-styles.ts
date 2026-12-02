export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger'
export type ButtonSize = 'md' | 'lg' | 'xl'

const BASE =
  'inline-flex items-center justify-center gap-2 font-semibold transition-colors duration-150 disabled:opacity-50'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-brand-600 text-white shadow-soft hover:bg-brand-700',
  secondary:
    'bg-white text-stone-800 shadow-soft ring-1 ring-stone-300 hover:bg-stone-50 dark:ring-0 dark:bg-stone-800 dark:text-stone-200 dark:shadow-none dark:hover:bg-stone-700',
  ghost: 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800',
  danger: 'bg-red-700 text-white hover:bg-red-800',
}

const SIZE: Record<ButtonSize, string> = {
  md: 'min-h-11 rounded-2xl px-4 text-sm',
  lg: 'min-h-14 rounded-2xl px-5 text-base',
  xl: 'min-h-20 rounded-3xl px-6 text-2xl font-semibold',
}

export interface ButtonStyleOptions {
  variant?: ButtonVariant
  size?: ButtonSize
  block?: boolean
  className?: string
}

/** Klassen für Buttons und Link-Buttons; die einzige Quelle für Button-Optik. */
export function buttonClass({
  variant = 'secondary',
  size = 'md',
  block = false,
  className = '',
}: ButtonStyleOptions = {}): string {
  return `${BASE} ${VARIANT[variant]} ${SIZE[size]} ${block ? 'w-full' : ''} ${className}`.trim()
}

export const FIELD_CLASS =
  'block min-h-11 w-full rounded-2xl border border-stone-400 bg-white px-3.5 py-2 text-base transition-colors duration-150 sm:text-sm dark:border-stone-600 dark:bg-stone-900'
