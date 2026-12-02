import type { ReactNode } from 'react'

/** Einheitliche Fehlermeldung auf Seiten und in Bereichen (Feldfehler bleiben direkt am Feld). */
export default function ErrorNotice({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <p
      role="alert"
      className={`rounded-2xl bg-red-50 dark:bg-red-950 p-3 text-sm text-red-800 dark:text-red-200 ${className}`}
    >
      {children}
    </p>
  )
}
