import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Copy, X } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Input'
import type { Row, RowType } from '@/domain/pattern'
import { typeOf } from '@/domain/structure'

/** Arten, die der Editor anbietet (Gruppen nur per Import). */
const TYPE_LABEL: Partial<Record<RowType, string>> = {
  row: 'Reihe',
  round: 'Runde',
  step: 'Schritt',
}

/** Text einer einfachen Reihe (Werte pro Größe zeigt der Editor schreibgeschützt). */
const text = (v: Row['label']) => (typeof v === 'string' ? v : '')
const numberOrEmpty = (v: Row['stitchCount']) => (typeof v === 'number' ? v : '')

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

/** Sichtbare Beschriftung über einem Feld (das Feld behält sein eigenes `aria-label`). */
function LabeledField({
  label,
  className,
  hideFromSm,
  children,
}: {
  label: string
  className: string
  /** Ab `sm` nur für Screenreader (die erste Reihe zeigt die Beschriftung immer). */
  hideFromSm?: boolean
  children: ReactNode
}) {
  return (
    <label className={`block ${className}`}>
      <span
        className={`mb-0.5 block text-xs text-stone-600 dark:text-stone-400 ${hideFromSm ? 'sm:sr-only' : ''}`}
      >
        {label}
      </span>
      {children}
    </label>
  )
}

/**
 * Eine Reihe in einer Zeile: Label · Anweisung · Maschen. Wiederholen, Verschieben, Duplizieren
 * und Löschen stehen ab `sm` in derselben Zeile, auf dem Handy hinter dem Aufklapp-Button.
 * Auf dem Handy steht die Anweisung in einer eigenen Zeile über die volle Breite (sonst zu schmal).
 */
export default function RowEditor(props: Props) {
  const { row, number, isFirst, isLast, errors, errorPrefix, onChange } = props
  const instructionError = errors[`${errorPrefix}.instruction`]
  const repeatError = errors[`${errorPrefix}.repeat`]
  const stitchError = errors[`${errorPrefix}.stitchCount`]
  const [open, setOpen] = useState(false)
  const isStep = typeOf(row) === 'step'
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
    if (text(row.instruction).trim() !== '') props.onEnter()
  }

  return (
    <li className="rounded-2xl bg-brand-50 p-2 dark:bg-stone-950 dark:ring-1 dark:ring-stone-800">
      <div className="flex flex-wrap items-end gap-2">
        <LabeledField
          label="Label"
          className="min-w-0 flex-1 sm:w-20 sm:flex-none"
          hideFromSm={!isFirst}
        >
          <Input
            aria-label={`Reihe ${number} Label`}
            value={text(row.label)}
            onChange={(e) => onChange({ ...row, label: e.target.value })}
            className="px-2 sm:px-3"
          />
        </LabeledField>
        <LabeledField
          label="Anweisung"
          className="order-last min-w-0 basis-full sm:order-none sm:basis-0 sm:flex-1"
          hideFromSm={!isFirst}
        >
          <Input
            ref={instructionRef}
            aria-label={`Reihe ${number} Anweisung`}
            aria-invalid={instructionError ? true : undefined}
            value={text(row.instruction)}
            onChange={(e) => onChange({ ...row, instruction: e.target.value })}
            onKeyDown={onKeyDown}
            enterKeyHint="next"
            placeholder="z. B. 6 fM in Fadenring"
          />
        </LabeledField>
        <LabeledField label="Maschen" className="w-20 shrink-0" hideFromSm={!isFirst}>
          <Input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={`Reihe ${number} Maschenzahl`}
            aria-invalid={stitchError ? true : undefined}
            value={numberOrEmpty(row.stitchCount)}
            disabled={isStep}
            onChange={(e) => onChange({ ...row, stitchCount: toInt(e.target.value) })}
            className="px-2 sm:px-3"
          />
        </LabeledField>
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
          className={`${detailsShown ? 'flex' : 'hidden'} order-last basis-full items-end gap-1 sm:order-none sm:flex sm:basis-auto`}
        >
          <LabeledField label="Art" className="mr-1 w-28" hideFromSm={!isFirst}>
            <Select
              aria-label={`Reihe ${number} Art`}
              value={typeOf(row)}
              onChange={(e) => {
                const type = e.target.value as RowType
                // Schritte haben keine Maschenzahl und keine Wiederholung.
                const next: Row = { ...row, type: type === 'row' ? undefined : type }
                if (type === 'step') {
                  delete next.stitchCount
                  delete next.repeat
                }
                onChange(next)
              }}
              className="px-2 sm:px-3"
            >
              {Object.entries(TYPE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </Select>
          </LabeledField>
          <LabeledField label="Wdh." className="mr-1 w-20" hideFromSm={!isFirst}>
            <Input
              type="number"
              min={1}
              inputMode="numeric"
              aria-label={`Reihe ${number} Wiederholungen`}
              aria-invalid={repeatError ? true : undefined}
              title="Wiederholungen"
              value={numberOrEmpty(row.repeat)}
              disabled={isStep}
              onChange={(e) => onChange({ ...row, repeat: toInt(e.target.value) })}
              className="px-2 sm:px-3"
            />
          </LabeledField>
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
