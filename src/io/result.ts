export type Result<T, E> = { ok: true; value: T } | { ok: false; error: E }

export const ok = <T>(value: T): Result<T, never> => ({ ok: true, value })
export const fail = <E>(error: E): Result<never, E> => ({ ok: false, error })

/** Ein Fehler beim Einlesen; `path` ist der Feldpfad, z. B. `sections[0].rows[1].instruction`. */
export interface ImportError {
  path: string
  message: string
}

export function formatImportError(e: ImportError): string {
  return e.path ? `${e.path}: ${e.message}` : e.message
}
