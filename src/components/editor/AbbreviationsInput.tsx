import { useState } from 'react'
import { Plus, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import {
  abbreviationsToRows,
  overriddenAbbreviationRows,
  rowsToAbbreviations,
  type AbbreviationRow,
} from '@/domain/editor'
import { newId } from '@/lib/ids'

interface Props {
  /** Ausgangswert; wird nur beim ersten Anzeigen gelesen. */
  initial: Record<string, string> | undefined
  onChange: (abbreviations: Record<string, string> | undefined) => void
}

/** Schlüssel/Wert-Liste („fM“ → „feste Masche“). Leere Zeilen bleiben beim Tippen stehen, gespeichert werden nur ausgefüllte. */
export default function AbbreviationsInput({ initial, onChange }: Props) {
  const [rows, setRows] = useState<AbbreviationRow[]>(() => abbreviationsToRows(initial))
  const overridden = overriddenAbbreviationRows(rows)

  function update(next: AbbreviationRow[]) {
    setRows(next)
    onChange(rowsToAbbreviations(next))
  }

  return (
    <fieldset>
      <legend className="text-sm font-medium text-stone-700 dark:text-stone-300">
        Abkürzungen
      </legend>
      <p className="mt-0.5 text-xs text-stone-600 dark:text-stone-400">
        Erklärungen erscheinen in der Detailansicht, z. B. fM = feste Masche.
      </p>
      <ul className="mt-1 space-y-2">
        {rows.map((row, i) => {
          const duplicate = overridden.has(i)
          return (
            <li key={row.id}>
              <div className="flex gap-2">
                <div className="w-24 shrink-0">
                  <Input
                    aria-label={`Abkürzung ${i + 1}`}
                    aria-invalid={duplicate ? true : undefined}
                    value={row.key}
                    placeholder="fM"
                    onChange={(e) =>
                      update(rows.map((x) => (x.id === row.id ? { ...x, key: e.target.value } : x)))
                    }
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <Input
                    aria-label={`Bedeutung ${i + 1}`}
                    value={row.value}
                    placeholder="feste Masche"
                    onChange={(e) =>
                      update(
                        rows.map((x) => (x.id === row.id ? { ...x, value: e.target.value } : x)),
                      )
                    }
                  />
                </div>
                <IconButton
                  aria-label={`Abkürzung ${i + 1} entfernen`}
                  onClick={() => update(rows.filter((x) => x.id !== row.id))}
                >
                  <X size={18} aria-hidden="true" />
                </IconButton>
              </div>
              {duplicate && (
                <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
                  Diese Abkürzung steht weiter unten nochmals; dort gilt sie.
                </p>
              )}
            </li>
          )
        })}
      </ul>
      <Button
        className="mt-2"
        onClick={() => update([...rows, { id: newId(), key: '', value: '' }])}
      >
        <Plus size={18} aria-hidden="true" />
        Abkürzung hinzufügen
      </Button>
    </fieldset>
  )
}
