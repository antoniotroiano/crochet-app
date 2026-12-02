import type { z } from 'zod'
import type { ImportError } from './result'

const TYPE_NAMES: Record<string, string> = {
  string: 'Text',
  number: 'Zahl',
  int: 'ganze Zahl',
  boolean: 'Ja/Nein',
  array: 'Liste',
  object: 'Objekt',
  record: 'Objekt',
}

/** `['sections', 0, 'rows', 1]` → `sections[0].rows[1]` */
export function formatPath(path: readonly PropertyKey[]): string {
  return path.reduce<string>((acc, seg) => {
    if (typeof seg === 'number') return `${acc}[${seg}]`
    const s = String(seg)
    return acc ? `${acc}.${s}` : s
  }, '')
}

function translate(issue: z.core.$ZodIssue): string {
  switch (issue.code) {
    case 'invalid_type':
      if (/received undefined/.test(issue.message)) return 'Pflichtfeld fehlt.'
      return `Falscher Typ, erwartet wird: ${TYPE_NAMES[issue.expected] ?? issue.expected}.`
    case 'too_small':
      if (issue.origin === 'string') return 'Darf nicht leer sein.'
      return `Muss mindestens ${String(issue.minimum)} sein.`
    case 'invalid_value':
      return `Ungültiger Wert (erlaubt: ${issue.values.map((v) => JSON.stringify(v)).join(', ')}).`
    case 'invalid_union':
      return 'Ungültiger Wert.'
    default:
      return issue.message
  }
}

export function zodIssuesToImportErrors(error: z.ZodError): ImportError[] {
  return error.issues.flatMap((issue) =>
    // Unbekannte Felder einzeln mit vollem Pfad melden (`sections[0].rows[1].foo: Unbekanntes Feld.`).
    issue.code === 'unrecognized_keys'
      ? issue.keys.map((key) => ({
          path: formatPath([...issue.path, key]),
          message: 'Unbekanntes Feld.',
        }))
      : [{ path: formatPath(issue.path), message: translate(issue) }],
  )
}
