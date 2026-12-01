import { useEffect, useRef } from 'react'

export interface CrochetShortcuts {
  next: () => void
  prev: () => void
  counterUp: () => void
  counterDown: () => void
  undo: () => void
  toggleHelp: () => void
}

const TYPING = 'input, textarea, select, [contenteditable="true"]'
const INTERACTIVE = `${TYPING}, button, a, summary, [role="menuitem"]`

/**
 * Tastenkürzel für den Häkelmodus (Desktop): Leertaste/Enter = weiter, Rücktaste = zurück,
 * `+`/`-` = Zähler, Strg/Cmd+Z = rückgängig, `?` = Hilfe.
 * Leertaste und Enter gelten nicht auf Buttons und Links (dort lösen sie selbst einen Klick aus),
 * alle Kürzel nicht beim Tippen in Feldern.
 */
export function useCrochetShortcuts(handlers: CrochetShortcuts) {
  const ref = useRef(handlers)
  useEffect(() => {
    ref.current = handlers
  })

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented) return
      const target = e.target instanceof Element ? e.target : null
      const typing = Boolean(target?.closest(TYPING))
      const h = ref.current

      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z') {
        if (typing) return // Rückgängig im Textfeld gehört dem Browser
        e.preventDefault()
        h.undo()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey || typing) return

      switch (e.key) {
        case ' ':
        case 'Enter':
          if (e.repeat || target?.closest(INTERACTIVE)) return
          e.preventDefault()
          h.next()
          break
        case 'Backspace':
          if (e.repeat) return
          e.preventDefault()
          h.prev()
          break
        case '+':
        case '=':
          e.preventDefault()
          h.counterUp()
          break
        case '-':
          e.preventDefault()
          h.counterDown()
          break
        case '?':
          e.preventDefault()
          h.toggleHelp()
          break
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
