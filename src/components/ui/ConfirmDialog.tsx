import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button'

interface Props {
  open: boolean
  title: string
  children?: ReactNode
  confirmLabel: string
  cancelLabel?: string
  /** `danger` färbt die Bestätigung rot (Löschen, Zurücksetzen). */
  tone?: 'danger' | 'neutral'
  onConfirm: () => void
  onCancel: () => void
}

/**
 * Modale Rückfrage auf Basis von `<dialog>`: Fokusfalle und Esc kommen vom Browser.
 * Der Fokus liegt zunächst auf „Abbrechen“, damit Enter nichts Zerstörerisches auslöst.
 */
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Abbrechen',
  tone = 'danger',
  onConfirm,
  onCancel,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '') // jsdom und sehr alte Browser
    cancelRef.current?.focus()
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])

  if (!open) return null
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault() // Esc: Zustand liegt beim Aufrufer
        onCancel()
      }}
      onClick={(e) => {
        if (e.target === ref.current) onCancel() // Klick auf den Hintergrund
      }}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-xl border border-stone-200 bg-white p-5 text-stone-900 shadow-xl backdrop:bg-black/50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
    >
      <h2 id={titleId} className="text-lg font-semibold">
        {title}
      </h2>
      {children && (
        <div className="mt-2 text-sm text-stone-700 dark:text-stone-300">{children}</div>
      )}
      <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row">
        <Button ref={cancelRef} variant="secondary" className="flex-1" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button
          variant={tone === 'danger' ? 'danger' : 'primary'}
          className="flex-1"
          onClick={onConfirm}
        >
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
