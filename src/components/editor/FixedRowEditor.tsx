import { ArrowDown, ArrowUp, Lock, X } from 'lucide-react'
import { IconButton } from '@/components/ui/Button'
import type { Row } from '@/domain/pattern'
import { formatSized } from '@/domain/format'
import { isPerSize, typeOf } from '@/domain/structure'

/** Gruppe oder Reihe mit Werten pro Größe: im Editor nur verschieben oder löschen. */
export function isFixedRow(row: Row): boolean {
  return (
    typeOf(row) === 'group' ||
    [row.label, row.instruction, row.stitchCount, row.repeat, row.stitchChange].some((v) =>
      isPerSize(v),
    )
  )
}

interface Props {
  row: Row
  number: number
  sizes?: readonly string[]
  isFirst: boolean
  isLast: boolean
  onMove: (delta: number) => void
  onRemove: () => void
}

/**
 * Schreibgeschützte Zeile im Editor: Wiederholungsgruppen und Werte pro Größe kommen aus dem
 * JSON-Import (Version 2) und bleiben beim Speichern unverändert erhalten.
 */
export default function FixedRowEditor({
  row,
  number,
  sizes,
  isFirst,
  isLast,
  onMove,
  onRemove,
}: Props) {
  const isGroup = typeOf(row) === 'group'
  const label = formatSized(row.label, sizes)
  const repeat = formatSized(row.repeat, sizes)
  const count = formatSized(row.stitchCount, sizes)
  return (
    <li className="rounded-2xl border border-dashed border-stone-300 bg-stone-50 p-2 text-sm dark:border-stone-700 dark:bg-stone-950">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1 px-1 py-1">
          <p className="break-words">
            <span className="font-bold">{label || (isGroup ? 'Gruppe' : `Reihe ${number}`)}</span>
            {isGroup && repeat && ` · ${repeat}×`}
            {' – '}
            {formatSized(row.instruction, sizes)}
            {!isGroup && repeat && ` · ${repeat}× wiederholen`}
            {count && ` (${count} M)`}
          </p>
          {isGroup && (
            <ul className="mt-1 border-l-2 border-stone-200 pl-2 text-stone-700 dark:border-stone-700 dark:text-stone-300">
              {(row.rows ?? []).map((c) => (
                <li key={c.id} className="break-words">
                  {formatSized(c.instruction, sizes)}
                  {c.repeat !== undefined && ` · ${formatSized(c.repeat, sizes)}×`}
                  {c.stitchChange !== undefined && ` (${formatSized(c.stitchChange, sizes)} M)`}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1 flex items-center gap-1 text-xs text-stone-600 dark:text-stone-400">
            <Lock size={12} aria-hidden="true" />
            {isGroup ? 'Wiederholungsgruppe' : 'Werte pro Größe'}: nur per JSON-Import änderbar.
          </p>
        </div>
        <IconButton
          aria-label={`Reihe ${number} nach oben`}
          disabled={isFirst}
          onClick={() => onMove(-1)}
        >
          <ArrowUp size={18} aria-hidden="true" />
        </IconButton>
        <IconButton
          aria-label={`Reihe ${number} nach unten`}
          disabled={isLast}
          onClick={() => onMove(1)}
        >
          <ArrowDown size={18} aria-hidden="true" />
        </IconButton>
        <IconButton aria-label={`Reihe ${number} löschen`} onClick={onRemove}>
          <X size={18} aria-hidden="true" />
        </IconButton>
      </div>
    </li>
  )
}
