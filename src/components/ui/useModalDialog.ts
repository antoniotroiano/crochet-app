import { useEffect, useRef } from 'react'

/** Öffnet ein `<dialog>` modal, solange `open` gilt (Fallback ohne `showModal`: jsdom, sehr alte Browser). */
export function useModalDialog(open: boolean) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (!open || !dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
    return () => {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
    }
  }, [open])
  return ref
}
