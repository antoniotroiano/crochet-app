import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button'
import { useModalDialog } from './useModalDialog'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  closeLabel?: string
  onClose: () => void
}

/** Modaler Hinweis mit einem „Schließen“-Button (Esc und Klick auf den Hintergrund schließen ebenfalls). */
export default function InfoDialog({
  open,
  title,
  children,
  closeLabel = 'Schließen',
  onClose,
}: Props) {
  const ref = useModalDialog(open)
  const closeRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    if (open) closeRef.current?.focus()
  }, [open])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl backdrop:bg-black/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      <div className="mt-3 text-sm text-stone-700 dark:text-stone-300">{children}</div>
      <Button ref={closeRef} variant="primary" block className="mt-4" onClick={onClose}>
        {closeLabel}
      </Button>
    </dialog>
  )
}
