import type { ComponentProps } from 'react'
import { ChevronDown } from 'lucide-react'
import { FIELD_CLASS } from './button-styles'

const cx = (extra?: string) => (extra ? `${FIELD_CLASS} ${extra}` : FIELD_CLASS)

/** Einzeiliges Feld; ≥ 16 px auf dem Handy (kein iOS-Zoom). Abstand zum Label über `className`. */
export function Input({ className, ...rest }: ComponentProps<'input'>) {
  return <input className={cx(className)} {...rest} />
}

export function Textarea({ className, ...rest }: ComponentProps<'textarea'>) {
  return <textarea className={cx(className)} {...rest} />
}

/** Auswahlfeld mit eigenem Pfeil: etwas Abstand zum Rand statt des Systempfeils. */
export function Select({ className, ...rest }: ComponentProps<'select'>) {
  return (
    <span className="relative block">
      <select className={cx(`appearance-none pr-11 ${className ?? ''}`.trim())} {...rest} />
      <ChevronDown
        size={18}
        aria-hidden="true"
        className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-stone-500 dark:text-stone-400"
      />
    </span>
  )
}
