import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'
import { FIELD_CLASS } from './button-styles'

const cx = (extra?: string) => (extra ? `${FIELD_CLASS} ${extra}` : FIELD_CLASS)

/** Einzeiliges Feld; ≥ 16 px auf dem Handy (kein iOS-Zoom). Abstand zum Label über `className`. */
export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(className)} {...rest} />
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(className)} {...rest} />
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(className)} {...rest} />
}
