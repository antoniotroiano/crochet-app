import { useEffect } from 'react'

/** Tastatur-relevante Felder: Text, Zahl, Suche usw., nicht Checkbox/Radio/Datei. */
function isTextField(el: EventTarget | null): boolean {
  if (el instanceof HTMLTextAreaElement) return true
  if (!(el instanceof HTMLInputElement)) return false
  return !['checkbox', 'radio', 'file', 'range', 'button', 'submit', 'color'].includes(el.type)
}

/**
 * Setzt `data-typing` auf `<html>`, solange ein Textfeld Fokus hat (auf dem Handy: Bildschirmtastatur
 * offen). Das Tailwind-Variant `typing:` blendet damit feste Leisten aus, die sonst über der Tastatur kleben.
 */
export function useTypingAttribute() {
  useEffect(() => {
    const root = document.documentElement
    const onIn = (e: FocusEvent) => {
      if (isTextField(e.target)) root.dataset.typing = ''
    }
    const onOut = () => {
      delete root.dataset.typing
    }
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', onOut)
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', onOut)
      delete root.dataset.typing
    }
  }, [])
}
