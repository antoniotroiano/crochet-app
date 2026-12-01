import type { ReactNode } from 'react'

interface Props {
  label: string
  error?: string
  hint?: string
  children: ReactNode
}

/** Beschriftetes Feld mit Fehlermeldung. Das Eingabeelement steht als Kind im <label>. */
export default function Field({ label, error, hint, children }: Props) {
  return (
    <label className="block text-sm font-medium text-stone-700">
      {label}
      {children}
      {hint && !error && (
        <span className="mt-1 block text-xs font-normal text-stone-500">{hint}</span>
      )}
      {error && (
        <span role="alert" className="mt-1 block text-xs font-normal text-red-700">
          {error}
        </span>
      )}
    </label>
  )
}
