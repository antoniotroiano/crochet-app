import { useState } from 'react'
import { duplicateRow, emptyRow, insertAfter, moveItem } from '@/domain/editor'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import type { Row, Section } from '@/domain/pattern'
import { parseQuickRows } from '@/io/quickRows'
import RowEditor from './RowEditor'
import { btnGhost, iconBtn, inputClass } from './styles'

interface Props {
  section: Section
  index: number
  count: number
  errors: Record<string, string>
  onChange: (section: Section) => void
  onMove: (delta: number) => void
  onRemove: () => void
}

export default function SectionEditor({
  section,
  index,
  count,
  errors,
  onChange,
  onMove,
  onRemove,
}: Props) {
  const n = index + 1
  const [quick, setQuick] = useState('')
  const rows = section.rows
  const setRows = (next: Row[]) => onChange({ ...section, rows: next })

  function addQuickRows() {
    const parsed = parseQuickRows(quick, rows.length)
    if (parsed.length === 0) return
    setRows([...rows, ...parsed])
    setQuick('')
  }

  const [confirmRemove, setConfirmRemove] = useState(false)

  function remove() {
    if (rows.length > 0) setConfirmRemove(true)
    else onRemove()
  }

  return (
    <section
      aria-label={`Abschnitt ${n}`}
      className="space-y-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4"
    >
      <div className="flex items-end gap-2">
        <label className="min-w-0 flex-1 text-sm font-medium text-stone-700 dark:text-stone-300">
          {`Abschnitt ${n} Titel`}
          <input
            value={section.title}
            onChange={(e) => onChange({ ...section, title: e.target.value })}
            placeholder="z. B. Kopf, Arme (2x)"
            className={inputClass}
          />
        </label>
        <button
          type="button"
          aria-label={`Abschnitt ${n} nach oben`}
          disabled={index === 0}
          onClick={() => onMove(-1)}
          className={iconBtn}
        >
          ↑
        </button>
        <button
          type="button"
          aria-label={`Abschnitt ${n} nach unten`}
          disabled={index === count - 1}
          onClick={() => onMove(1)}
          className={iconBtn}
        >
          ↓
        </button>
        <button
          type="button"
          aria-label={`Abschnitt ${n} löschen`}
          onClick={remove}
          className={iconBtn}
        >
          ×
        </button>
      </div>

      <ConfirmDialog
        open={confirmRemove}
        title={`Abschnitt ${n} löschen?`}
        confirmLabel="Löschen"
        onConfirm={() => {
          setConfirmRemove(false)
          onRemove()
        }}
        onCancel={() => setConfirmRemove(false)}
      >
        Der Abschnitt enthält {rows.length} Reihe(n), die mit gelöscht werden.
      </ConfirmDialog>

      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        {`Abschnitt ${n} Notizen (Markdown)`}
        <textarea
          rows={2}
          value={section.notes ?? ''}
          onChange={(e) => onChange({ ...section, notes: e.target.value })}
          className={inputClass}
        />
      </label>

      {rows.length === 0 ? (
        <p className="text-sm text-stone-500 dark:text-stone-400">Noch keine Reihen.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, ri) => (
            <RowEditor
              key={row.id}
              row={row}
              number={ri + 1}
              isFirst={ri === 0}
              isLast={ri === rows.length - 1}
              errors={errors}
              errorPrefix={`sections.${index}.rows.${ri}`}
              onChange={(r) => setRows(rows.map((x, j) => (j === ri ? r : x)))}
              onMove={(d) => setRows(moveItem(rows, ri, d))}
              onDuplicate={() => setRows(insertAfter(rows, ri, duplicateRow(row)))}
              onRemove={() => setRows(rows.filter((_, j) => j !== ri))}
            />
          ))}
        </ol>
      )}

      <button
        type="button"
        onClick={() => setRows([...rows, emptyRow(rows.length)])}
        className={btnGhost}
      >
        + Reihe hinzufügen
      </button>

      <details className="rounded-lg border border-dashed border-stone-300 dark:border-stone-600 p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-stone-700 dark:text-stone-300">
          Schnell-Eingabe
        </summary>
        <label className="block text-xs text-stone-600 dark:text-stone-400">
          {`Abschnitt ${n} Schnell-Eingabe`}
          <textarea
            rows={4}
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder={'R1: 6 fM in Fadenring (6)\nR2: 6 zun (12)\nR3–5: 12 fM (12) x3'}
            className={inputClass}
          />
        </label>
        <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
          Eine Reihe pro Zeile: „Label: Anweisung (Maschen) x3“.
        </p>
        <button
          type="button"
          disabled={quick.trim() === ''}
          onClick={addQuickRows}
          className={`${btnGhost} mt-2`}
        >
          Reihen übernehmen
        </button>
      </details>
    </section>
  )
}
