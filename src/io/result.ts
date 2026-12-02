/** Ergebnis; bei Erfolg optional Warnungen (z. B. Maschenzahl einer Gruppe geht nicht auf). */
export type Result<T, E> =
  { ok: true; value: T; warnings?: ImportError[] } | { ok: false; error: E }

export const ok = <T>(value: T, warnings?: ImportError[]): Result<T, never> =>
  warnings && warnings.length > 0 ? { ok: true, value, warnings } : { ok: true, value }
export const fail = <E>(error: E): Result<never, E> => ({ ok: false, error })

/** Ein Fehler (oder eine Warnung) beim Einlesen; `path` ist der Feldpfad, z. B. `sections[0].rows[1].instruction`. */
export interface ImportError {
  path: string
  message: string
}

export function formatImportError(e: ImportError): string {
  return e.path ? `${e.path}: ${e.message}` : e.message
}
