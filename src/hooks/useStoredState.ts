import { useCallback, useState } from 'react'

/**
 * State, der in `localStorage` überlebt. `parse` prüft den gespeicherten Text und liefert `undefined`
 * bei ungültigen Werten (dann gilt `initial`). Fehlt der Speicher (privater Modus), bleibt es beim State.
 */
export function useStoredState<T>(
  key: string,
  initial: T,
  parse: (raw: string) => T | undefined,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      return raw === null ? initial : (parse(raw) ?? initial)
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (next: T) => {
      setValue(next)
      try {
        localStorage.setItem(key, String(next))
      } catch {
        // Speicher voll oder gesperrt: Wert gilt nur für diese Sitzung
      }
    },
    [key],
  )
  return [value, set]
}
