import { useState } from 'react'
import { duplicateRow, emptyRow, insertAfter, moveItem } from '@/domain/editor'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import type { Row, Section } from '@/domain/pattern'
import { parseQuickRows } from '@/io/quickRows'
import RowEditor from './RowEditor'
import FixedRowEditor, { isFixedRow } from './FixedRowEditor'
import { formatSized } from '@/domain/format'
import { isPerSize } from '@/domain/structure'
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react'
import { Button, IconButton } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Input, Textarea } from '@/components/ui/Input'

function toInt(value: string): number | undefined {
  if (value.trim() === '') return undefined
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : undefined
}

interface Props {
  section: Section
  /** Größen der Anleitung (nur zur Anzeige von Werten pro Größe). */
  sizes?: readonly string[]
  index: number
  count: number
  errors: Record<string, string>
  onChange: (section: Section) => void
  onMove: (delta: number) => void
  onRemove: () => void
}

export default function SectionEditor({
  section,
  sizes,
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
  /** Zuletzt gelöschte Reihe: lässt sich direkt unter der Liste zurückholen. */
  const [removed, setRemoved] = useState<{ row: Row; index: number; number: number } | null>(null)
  /** Zuletzt angelegte Reihe: ihre Anweisung bekommt beim Anzeigen den Fokus. */
  const [focusRowId, setFocusRowId] = useState<string | null>(null)

  function addRowAt(position: number) {
    const created = emptyRow(position)
    setFocusRowId(created.id)
    setRows(insertAfter(rows, position - 1, created))
  }

  function removeRow(ri: number) {
    setRemoved({ row: rows[ri], index: ri, number: ri + 1 })
    setRows(rows.filter((_, j) => j !== ri))
  }

  function restoreRow() {
    if (!removed) return
    const at = Math.min(removed.index, rows.length)
    setRows([...rows.slice(0, at), removed.row, ...rows.slice(at)])
    setRemoved(null)
  }

  function remove() {
    if (rows.length > 0) setConfirmRemove(true)
    else onRemove()
  }

  return (
    <Card as="section" aria-label={`Abschnitt ${n}`} className="space-y-3">
      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        {`Abschnitt ${n} Titel`}
        <Input
          value={section.title}
          onChange={(e) => onChange({ ...section, title: e.target.value })}
          placeholder="z. B. Kopf, Arme"
          className="mt-1"
        />
      </label>
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Wie oft häkeln?
          <span className="mt-1 flex items-center gap-2 font-normal">
            <span className="w-20">
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label={`Abschnitt ${n} Durchgänge`}
                aria-invalid={errors[`sections.${index}.repeat`] ? true : undefined}
                value={isPerSize(section.repeat) ? '' : (section.repeat ?? '')}
                placeholder={isPerSize(section.repeat) ? formatSized(section.repeat, sizes) : '1'}
                disabled={isPerSize(section.repeat)}
                onChange={(e) => onChange({ ...section, repeat: toInt(e.target.value) })}
                className="px-2 sm:px-3"
              />
            </span>
            Mal
          </span>
        </label>
        <div className="ml-auto flex gap-1">
          <IconButton
            aria-label={`Abschnitt ${n} nach oben`}
            disabled={index === 0}
            onClick={() => onMove(-1)}
          >
            <ArrowUp size={18} aria-hidden="true" />
          </IconButton>
          <IconButton
            aria-label={`Abschnitt ${n} nach unten`}
            disabled={index === count - 1}
            onClick={() => onMove(1)}
          >
            <ArrowDown size={18} aria-hidden="true" />
          </IconButton>
          <IconButton aria-label={`Abschnitt ${n} löschen`} onClick={remove}>
            <X size={18} aria-hidden="true" />
          </IconButton>
        </div>
      </div>
      <p className="text-xs text-stone-600 dark:text-stone-400">
        Leer lassen heißt einmal. Für zwei gleiche Arme trägst du 2 ein.
      </p>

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
        {`Abschnitt ${n} Beschreibung (Markdown, steht über den Reihen)`}
        <Textarea
          rows={2}
          value={section.description ?? ''}
          onChange={(e) => onChange({ ...section, description: e.target.value })}
          className="mt-1"
        />
      </label>
      {section.dimensions && (
        <p className="text-xs text-stone-600 dark:text-stone-400">
          Maße aus dem Import:{' '}
          {[
            section.dimensions.length !== undefined &&
              `Länge ${formatSized(section.dimensions.length, sizes)}`,
            section.dimensions.width !== undefined &&
              `Breite ${formatSized(section.dimensions.width, sizes)}`,
          ]
            .filter(Boolean)
            .join(', ')}{' '}
          {section.dimensions.unit ?? 'cm'}
        </p>
      )}

      <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
        {`Abschnitt ${n} Notizen (Markdown)`}
        <Textarea
          rows={2}
          value={section.notes ?? ''}
          onChange={(e) => onChange({ ...section, notes: e.target.value })}
          className="mt-1"
        />
      </label>

      {rows.length === 0 ? (
        <p className="text-sm text-stone-600 dark:text-stone-400">Noch keine Reihen.</p>
      ) : (
        <ol className="space-y-2">
          {rows.map((row, ri) =>
            isFixedRow(row) ? (
              <FixedRowEditor
                key={row.id}
                row={row}
                number={ri + 1}
                sizes={sizes}
                isFirst={ri === 0}
                isLast={ri === rows.length - 1}
                onMove={(d) => setRows(moveItem(rows, ri, d))}
                onRemove={() => removeRow(ri)}
              />
            ) : (
              <RowEditor
                key={row.id}
                row={row}
                number={ri + 1}
                isFirst={ri === 0}
                isLast={ri === rows.length - 1}
                errors={errors}
                errorPrefix={`sections.${index}.rows.${ri}`}
                autoFocus={row.id === focusRowId}
                onEnter={() => addRowAt(ri + 1)}
                onChange={(r) => setRows(rows.map((x, j) => (j === ri ? r : x)))}
                onMove={(d) => setRows(moveItem(rows, ri, d))}
                onDuplicate={() => setRows(insertAfter(rows, ri, duplicateRow(row)))}
                onRemove={() => removeRow(ri)}
              />
            ),
          )}
        </ol>
      )}

      {removed && (
        <p
          role="status"
          className="flex flex-wrap items-center gap-2 rounded-2xl bg-stone-100 px-3 py-1 text-sm text-stone-700 dark:bg-stone-800 dark:text-stone-300"
        >
          Reihe {removed.number} gelöscht.
          <Button variant="ghost" onClick={restoreRow}>
            Rückgängig
          </Button>
        </p>
      )}

      <Button onClick={() => addRowAt(rows.length)}>
        <Plus size={18} aria-hidden="true" />
        Reihe hinzufügen
      </Button>

      <details className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-600 p-3">
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-stone-700 dark:text-stone-300">
          Mehrere Reihen auf einmal einfügen
        </summary>
        <p className="text-sm text-stone-700 dark:text-stone-300">
          Hast du die Anleitung schon als Text? Füge sie hier ein: Jede Zeile wird eine Reihe.
        </p>
        <label className="mt-2 block text-xs text-stone-600 dark:text-stone-400">
          {`Abschnitt ${n} Reihen als Text`}
          <Textarea
            rows={4}
            value={quick}
            onChange={(e) => setQuick(e.target.value)}
            placeholder={'R1: 6 fM in Fadenring (6)\nR2: 6 zun (12)\nR3–5: 12 fM (12) x3'}
            className="mt-1"
          />
        </label>
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          Aufbau: „Label: Anweisung (Maschen)“. Mit „x3“ am Ende wird die Reihe dreimal gehäkelt.
        </p>
        <Button disabled={quick.trim() === ''} onClick={addQuickRows} className="mt-2">
          Als Reihen einfügen
        </Button>
      </details>
    </Card>
  )
}
