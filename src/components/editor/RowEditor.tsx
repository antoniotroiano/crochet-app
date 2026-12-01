import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, X } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import type { Row } from '@/domain/pattern'

interface Props {
  row: Row
  /** Laufende Nummer in der Anzeige (ab 1), nur für Beschriftungen. */
  number: number
  isFirst: boolean
  isLast: boolean
  errors: Record<string, string>
  errorPrefix: string
  /** Fokus beim ersten Anzeigen in die Anweisung setzen (frisch angelegte Reihe). */
  autoFocus?: boolean
  onChange: (row: Row) => void
  onMove: (delta: number) => void
  onDuplicate: () => void
  onRemove: () => void
  /** Enter in der Anweisung: nächste Reihe anlegen. */
  onEnter: () => void
}

function toInt(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : undefined
}

/**
 * Eine Reihe in einer Zeile: Label · Anweisung · Maschen. Wiederholen, Verschieben, Duplizieren
 * und Löschen stehen ab `sm` in derselben Zeile, auf dem Handy hinter dem Aufklapp-Button.
 */
export default function RowEditor(props: Props) {
  const { row, number, isFirst, isLast, errors, errorPrefix, onChange } = props
  const instructionError = errors[`${errorPrefix}.instruction`]
  const repeatError = errors[`${errorPrefix}.repeat`]
  const stitchError = errors[`${errorPrefix}.stitchCount`]
  const [open, setOpen] = useState(false)
  const instructionRef = useRef<HTMLInputElement>(null)
  // Ein Fehler in den Details klappt sie auf, damit das Feld erreichbar ist.
  const detailsShown = open || Boolean(repeatError)

  useEffect(() => {
    if (props.autoFocus) instructionRef.current?.focus()
    // nur beim ersten Anzeigen
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return
    e.preventDefault() // sonst schickt Enter das Formular ab
    if (row.instruction.trim() !== '') props.onEnter()
  }

  return (
    <li className="rounded-lg border border-stone-200 bg-stone-50 p-2 dark:border-stone-700 dark:bg-stone-950">
      <div className="flex flex-wrap items-start gap-2">
        <Input
          aria-label={`Reihe ${number} Label`}
          title="Label"
          value={row.label}
          onChange={(e) => onChange({ ...row, label: e.target.value })}
          className="w-16 shrink-0 px-2 sm:w-20 sm:px-3"
        />
        <Input
          ref={instructionRef}
          aria-label={`Reihe ${number} Anweisung`}
          aria-invalid={instructionError ? true : undefined}
          value={row.instruction}
          onChange={(e) => onChange({ ...row, instruction: e.target.value })}
          onKeyDown={onKeyDown}
          enterKeyHint="next"
          placeholder="Anweisung"
          className="min-w-0 flex-1"
        />
        <Input
          type="number"
          min={0}
          inputMode="numeric"
          aria-label={`Reihe ${number} Maschenzahl`}
          aria-invalid={stitchError ? true : undefined}
          title="Maschen"
          placeholder="M."
          value={row.stitchCount ?? ''}
          onChange={(e) => onChange({ ...row, stitchCount: toInt(e.target.value) })}
          className="w-16 shrink-0 px-2 sm:w-20 sm:px-3"
        />
        <IconButton
          aria-label={`Reihe ${number} Details`}
          aria-expanded={detailsShown}
          aria-controls={`row-details-${row.id}`}
          onClick={() => setOpen((o) => !o)}
          className="sm:hidden"
        >
          <ChevronDown
            size={18}
            aria-hidden="true"
            className={`transition-transform duration-150 ${detailsShown ? 'rotate-180' : ''}`}
          />
        </IconButton>
        <div
          id={`row-details-${row.id}`}
          className={`${detailsShown ? 'flex' : 'hidden'} basis-full items-start gap-1 sm:flex sm:basis-auto`}
        >
          <Input
            type="number"
            min={1}
            inputMode="numeric"
            aria-label={`Reihe ${number} Wiederholungen`}
            aria-invalid={repeatError ? true : undefined}
            title="Wiederholungen"
            placeholder="Wdh."
            value={row.repeat ?? ''}
            onChange={(e) => onChange({ ...row, repeat: toInt(e.target.value) })}
            className="mr-1 w-20 px-2 sm:px-3"
          />
          <IconButton
            aria-label={`Reihe ${number} nach oben`}
            disabled={isFirst}
            onClick={() => props.onMove(-1)}
          >
            <ArrowUp size={18} aria-hidden="true" />
          </IconButton>
          <IconButton
            aria-label={`Reihe ${number} nach unten`}
            disabled={isLast}
            onClick={() => props.onMove(1)}
          >
            <ArrowDown size={18} aria-hidden="true" />
          </IconButton>
          <IconButton aria-label={`Reihe ${number} duplizieren`} onClick={props.onDuplicate}>
            <Copy size={18} aria-hidden="true" />
          </IconButton>
          <IconButton aria-label={`Reihe ${number} löschen`} onClick={props.onRemove}>
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      {instructionError && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
          {instructionError}
        </p>
      )}
      {(repeatError || stitchError) && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
          {repeatError ? 'Wiederholungen: ganze Zahl ab 1.' : 'Maschen: ganze Zahl ab 0.'}
        </p>
      )}
    </li>
  )
}
