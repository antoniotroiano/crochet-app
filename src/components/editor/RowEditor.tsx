import type { Row } from '@/domain/pattern'
import { iconBtn, inputClass } from './styles'

interface Props {
  row: Row
  /** Laufende Nummer in der Anzeige (ab 1), nur für Beschriftungen. */
  number: number
  isFirst: boolean
  isLast: boolean
  errors: Record<string, string>
  errorPrefix: string
  onChange: (row: Row) => void
  onMove: (delta: number) => void
  onDuplicate: () => void
  onRemove: () => void
}

function toInt(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : undefined
}

export default function RowEditor(props: Props) {
  const { row, number, isFirst, isLast, errors, errorPrefix, onChange } = props
  const instructionError = errors[`${errorPrefix}.instruction`]
  const repeatError = errors[`${errorPrefix}.repeat`]
  const stitchError = errors[`${errorPrefix}.stitchCount`]
  return (
    <li className="rounded-lg border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-950 p-3">
      <div className="grid grid-cols-[5rem_1fr] gap-2">
        <input
          aria-label={`Reihe ${number} Label`}
          value={row.label}
          onChange={(e) => onChange({ ...row, label: e.target.value })}
          className={`${inputClass} mt-0`}
        />
        <input
          aria-label={`Reihe ${number} Anweisung`}
          aria-invalid={instructionError ? true : undefined}
          value={row.instruction}
          onChange={(e) => onChange({ ...row, instruction: e.target.value })}
          placeholder="z. B. 6 fM in Fadenring"
          className={`${inputClass} mt-0`}
        />
      </div>
      {instructionError && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
          {instructionError}
        </p>
      )}
      <div className="mt-2 flex flex-wrap items-end gap-2">
        <label className="text-xs text-stone-600 dark:text-stone-400">
          Maschen
          <input
            type="number"
            min={0}
            inputMode="numeric"
            aria-label={`Reihe ${number} Maschenzahl`}
            value={row.stitchCount ?? ''}
            onChange={(e) => onChange({ ...row, stitchCount: toInt(e.target.value) })}
            className={`${inputClass} mt-0 w-24`}
          />
        </label>
        <label className="text-xs text-stone-600 dark:text-stone-400">
          Wiederholen
          <input
            type="number"
            min={1}
            inputMode="numeric"
            aria-label={`Reihe ${number} Wiederholungen`}
            value={row.repeat ?? ''}
            placeholder="1"
            onChange={(e) => onChange({ ...row, repeat: toInt(e.target.value) })}
            className={`${inputClass} mt-0 w-24`}
          />
        </label>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            aria-label={`Reihe ${number} nach oben`}
            disabled={isFirst}
            onClick={() => props.onMove(-1)}
            className={iconBtn}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Reihe ${number} nach unten`}
            disabled={isLast}
            onClick={() => props.onMove(1)}
            className={iconBtn}
          >
            ↓
          </button>
          <button
            type="button"
            aria-label={`Reihe ${number} duplizieren`}
            onClick={props.onDuplicate}
            className={iconBtn}
          >
            ⧉
          </button>
          <button
            type="button"
            aria-label={`Reihe ${number} löschen`}
            onClick={props.onRemove}
            className={iconBtn}
          >
            ×
          </button>
        </div>
      </div>
      {(repeatError || stitchError) && (
        <p role="alert" className="mt-1 text-xs text-red-700 dark:text-red-300">
          {repeatError ? 'Wiederholungen: ganze Zahl ab 1.' : 'Maschen: ganze Zahl ab 0.'}
        </p>
      )}
    </li>
  )
}
