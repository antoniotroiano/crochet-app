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
 *
 * Verschwindet das fokussierte Feld aus dem DOM (z. B. Seitenwechsel direkt nach „Anmelden“ mit
 * Enter), feuern Browser kein `focusout`. Ein MutationObserver räumt die Markierung dann auf, sonst
 * bliebe die Tab-Leiste bis zum Neustart der App verschwunden.
 */
export function useTypingAttribute() {
  useEffect(() => {
    const root = document.documentElement
    const clear = () => {
      delete root.dataset.typing
    }
    const onIn = (e: FocusEvent) => {
      if (isTextField(e.target)) root.dataset.typing = ''
    }
    const observer = new MutationObserver(() => {
      if ('typing' in root.dataset && !isTextField(document.activeElement)) clear()
    })
    document.addEventListener('focusin', onIn)
    document.addEventListener('focusout', clear)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => {
      document.removeEventListener('focusin', onIn)
      document.removeEventListener('focusout', clear)
      observer.disconnect()
      clear()
    }
  }, [])
}
