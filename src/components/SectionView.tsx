import { useState, type CSSProperties, type ReactNode } from 'react'
import { Check, Hand, Play, Repeat } from 'lucide-react'
import type { Pattern, Progress, Row, Section } from '@/domain/pattern'
import { formatNumber } from '@/domain/format'
import { activeSize, pickSize, plainRows, typeOf, type PlainRow } from '@/domain/structure'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Select } from '@/components/ui/Input'
import Markdown from './Markdown'

interface Props {
  section: Section
  progress: Progress
  /** Größen der Anleitung (für Werte pro Größe); die gewählte steht im Fortschritt. */
  sizes?: Pattern['sizes']
  /** Wenn gesetzt, lässt sich eine Reihe antippen und mit „Hier weiter“ als aktuelle Reihe setzen. */
  onSelectRow?: (rowId: string) => void
}

/**
 * Gemeinsame Spalten: Reihe · Anweisung · Maschen. Jede Reihe ist ein eigenes Grid, daher
 * richtet sich die Label-Spalte nach dem längsten Label der Sektion (--label-col), damit
 * lange Labels wie „Anschlag“ nicht in die Anweisung ragen und alle Reihen bündig bleiben.
 */
const COLS = 'grid grid-cols-[var(--label-col)_minmax(0,1fr)_var(--count-col)] items-start gap-x-3'

/** Breite der Label-Spalte: passt sich dem längsten Label an, höchstens rund ein Drittel. */
function labelColumn(lengths: number[]): string {
  const longest = Math.max(0, ...lengths)
  return `clamp(3.25rem, ${longest + 1}ch, 35%)`
}

const BADGE =
  'rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-bold text-accent-800 dark:bg-accent-900 dark:text-accent-200'
const SMALL_NOTE = 'mt-0.5 block text-xs font-semibold text-accent-800 dark:text-accent-200'

/** Ein Eintrag der Liste: Reihe/Runde/Schritt oder Gruppe mit ihren aufgelösten Einzelreihen. */
interface Entry {
  row: Row
  label: string
  instruction: string
  stitchCount?: number
  repeat?: number
  /** Nur bei Gruppen: die aufgelösten Einzelreihen (für Fortschritt und „Hier weiter“). */
  expanded?: PlainRow[]
}

function entriesOf(section: Section, size: string | undefined): Entry[] {
  const flat = plainRows(section.rows, size)
  return section.rows.map((row) => {
    const repeat = pickSize(row.repeat, size)
    const base = {
      row,
      label: pickSize(row.label, size),
      instruction: pickSize(row.instruction, size),
      stitchCount: pickSize(row.stitchCount, size),
      repeat: repeat !== undefined && repeat > 1 ? repeat : undefined,
    }
    return typeOf(row) === 'group'
      ? { ...base, expanded: flat.filter((f) => f.group?.id === row.id) }
      : base
  })
}

/** „60 × 58 cm (Länge × Breite)“ */
function dimensionsText(section: Section, size: string | undefined): string | undefined {
  const d = section.dimensions
  if (!d) return undefined
  const length = pickSize(d.length, size)
  const width = pickSize(d.width, size)
  if (length === undefined && width === undefined) return undefined
  const unit = d.unit ?? 'cm'
  if (length !== undefined && width !== undefined) {
    return `${formatNumber(length)} × ${formatNumber(width)} ${unit} (Länge × Breite)`
  }
  return length !== undefined
    ? `Länge ${formatNumber(length)} ${unit}`
    : `Breite ${formatNumber(width as number)} ${unit}`
}

const changeText = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0')

export default function SectionView({ section, progress, sizes, onSelectRow }: Props) {
  /** Angetippter Eintrag: erst „Hier weiter“ ändert den Fortschritt. */
  const [picked, setPicked] = useState<string>()
  /** Bei Gruppen: welche Einzelreihe „Hier weiter“ setzt. */
  const [pickedInGroup, setPickedInGroup] = useState<string>()
  const size = activeSize({ sizes }, progress)
  const entries = entriesOf(section, size)
  const sectionRepeat = pickSize(section.repeat, size)
  const dimensions = dimensionsText(section, size)
  // Ohne Maschenzahlen (z. B. Näh- oder Fertigstellungsschritte) bleibt nur Platz fürs Häkchen,
  // damit die Anweisung auf dem Handy nicht unnötig schmal wird.
  const hasCounts = entries.some((e) => e.stitchCount !== undefined)
  const isDone = (id: string) => progress.status !== 'fertig' && progress.doneRowIds.includes(id)

  function renderEntry(entry: Entry) {
    const { row } = entry
    const type = typeOf(row)
    const ids = entry.expanded ? entry.expanded.map((e) => e.id) : [row.id]
    // Nach einem fertigen Durchgang bleibt die Anleitung sauber lesbar (ohne Haken).
    const done = ids.length > 0 && ids.every(isDone)
    const currentId = ids.find((id) => id === progress.rowId)
    const current = currentId !== undefined && !isDone(currentId)
    const currentExpanded = entry.expanded?.find((e) => e.id === currentId)
    const strike = done ? 'line-through' : ''

    const countCell = (
      <span className="text-right tabular-nums text-stone-700 dark:text-stone-300">
        {entry.stitchCount !== undefined && (
          <>
            {entry.stitchCount}
            <span className="sr-only"> Maschen</span>
          </>
        )}
        {done && (
          <>
            <Check
              size={16}
              aria-hidden="true"
              className="ml-auto mt-1 text-emerald-700 dark:text-emerald-400"
            />
            <span className="sr-only">erledigt</span>
          </>
        )}
      </span>
    )

    let content: ReactNode
    if (type === 'step') {
      content = (
        <>
          <span
            className={`flex min-w-0 items-start gap-1 font-bold text-stone-700 [overflow-wrap:anywhere] dark:text-stone-300 ${strike}`}
          >
            <Hand size={14} aria-hidden="true" className="mt-1 shrink-0" />
            {entry.label || 'Schritt'}
          </span>
          <span className="min-w-0">
            <span className="sr-only">Arbeitsschritt: </span>
            <span className={`break-words italic ${strike}`}>{entry.instruction}</span>
            {progress.rowNotes?.[row.id] && <NoteLine text={progress.rowNotes[row.id]} />}
          </span>
          {countCell}
        </>
      )
    } else if (type === 'group') {
      const passes = entry.repeat ?? 1
      content = (
        <>
          <span className={`min-w-0 font-bold [overflow-wrap:anywhere] ${strike}`}>
            {entry.label}
          </span>
          <span className="min-w-0">
            <span className="flex flex-wrap items-center gap-2">
              <span className={BADGE}>
                <Repeat size={12} aria-hidden="true" className="mr-1 inline align-[-1px]" />
                {passes}×
              </span>
              {entry.instruction && (
                <span className={`break-words ${strike}`}>{entry.instruction}</span>
              )}
            </span>
            <ol
              aria-label={`Je Durchgang (${passes}×)`}
              className="mt-1.5 space-y-1 border-l-2 border-accent-200 pl-3 dark:border-accent-800"
            >
              {(row.rows ?? []).map((child) => {
                const reps = pickSize(child.repeat, size) ?? 1
                const change = pickSize(child.stitchChange, size)
                return (
                  <li key={child.id} className="flex items-baseline justify-between gap-2">
                    <span className={`min-w-0 break-words ${strike}`}>
                      {typeOf(child) === 'round' && <RoundMark />}
                      {pickSize(child.label, size) && (
                        <span className="mr-1 font-semibold">{pickSize(child.label, size)}:</span>
                      )}
                      {pickSize(child.instruction, size)}
                      {reps > 1 && (
                        <span className="ml-1 text-xs font-semibold text-accent-800 dark:text-accent-200">
                          {reps}×
                        </span>
                      )}
                    </span>
                    {change !== undefined && (
                      <span className="shrink-0 text-xs tabular-nums text-stone-600 dark:text-stone-400">
                        {changeText(change)} M
                      </span>
                    )}
                  </li>
                )
              })}
            </ol>
            {current && currentExpanded && (
              <span className={SMALL_NOTE}>
                Aktuell: {currentExpanded.label} · Durchgang {currentExpanded.group?.pass} von{' '}
                {passes}
                {currentExpanded.stitchCount !== undefined && ` · ${currentExpanded.stitchCount} M`}
              </span>
            )}
          </span>
          {countCell}
        </>
      )
    } else {
      content = (
        <>
          <span className={`min-w-0 font-bold [overflow-wrap:anywhere] ${strike}`}>
            {entry.label}
            {type === 'round' && (
              <span className="block">
                <RoundMark />
              </span>
            )}
          </span>
          <span className="min-w-0">
            <span className={`break-words ${strike}`}>{entry.instruction}</span>
            {entry.repeat && <span className={SMALL_NOTE}>{entry.repeat}× wiederholen</span>}
            {progress.rowNotes?.[row.id] && <NoteLine text={progress.rowNotes[row.id]} />}
          </span>
          {countCell}
        </>
      )
    }

    const tone =
      type === 'step'
        ? 'bg-stone-50 dark:bg-stone-900/60'
        : type === 'group'
          ? 'bg-accent-50/50 dark:bg-accent-950/30'
          : ''
    return (
      <li
        key={row.id}
        aria-current={current ? 'step' : undefined}
        className={`my-0.5 rounded-2xl px-2 ${done ? 'text-stone-600 dark:text-stone-400' : ''} ${
          current ? 'bg-brand-100 dark:bg-brand-950' : tone
        }`}
      >
        {onSelectRow && ids.length > 0 ? (
          <>
            <button
              type="button"
              aria-expanded={picked === row.id}
              onClick={() => {
                setPicked(picked === row.id ? undefined : row.id)
                setPickedInGroup(currentId ?? ids[0])
              }}
              className={`${COLS} min-h-11 w-full py-2.5 text-left`}
            >
              <span className="sr-only">{type === 'step' ? 'Schritt' : 'Reihe'} wählen: </span>
              {content}
            </button>
            {picked === row.id && (
              <div className="mb-2 space-y-2">
                {entry.expanded && (
                  <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
                    Ab welcher Reihe?
                    <Select
                      value={pickedInGroup ?? ids[0]}
                      onChange={(e) => setPickedInGroup(e.target.value)}
                      className="mt-1"
                    >
                      {entry.expanded.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.label}
                          {e.stitchCount !== undefined
                            ? ` · ${e.stitchCount} M`
                            : ''} (Durchgang {e.group?.pass})
                        </option>
                      ))}
                    </Select>
                  </label>
                )}
                <Button
                  variant="primary"
                  block
                  onClick={() => {
                    setPicked(undefined)
                    onSelectRow(entry.expanded ? (pickedInGroup ?? ids[0]) : row.id)
                  }}
                >
                  <Play size={18} aria-hidden="true" />
                  Hier weiter häkeln
                </Button>
              </div>
            )}
          </>
        ) : (
          <div className={`${COLS} py-2.5`}>{content}</div>
        )}
      </li>
    )
  }

  return (
    <Card
      as="section"
      className="px-3 sm:px-5"
      style={
        {
          // Schritte haben ein Symbol vor dem Label: etwa drei Zeichen mehr Platz.
          '--label-col': labelColumn(
            entries.map((e) =>
              typeOf(e.row) === 'step'
                ? (e.label || 'Schritt').trim().length + 3
                : e.label.trim().length,
            ),
          ),
          '--count-col': hasCounts ? '3.5rem' : '1rem',
        } as CSSProperties
      }
    >
      <h2 className="flex flex-wrap items-center gap-2 px-2 text-xl">
        {section.title || 'Ohne Titel'}
        {sectionRepeat !== undefined && sectionRepeat > 1 && (
          <span className={BADGE}>{sectionRepeat}× häkeln</span>
        )}
      </h2>
      {dimensions && (
        <p className="mt-1 px-2 text-sm font-semibold text-stone-700 dark:text-stone-300">
          <span className="sr-only">Maße: </span>
          {dimensions}
        </p>
      )}
      {section.description && (
        <div className="mt-2 px-2 text-sm text-stone-700 dark:text-stone-300">
          <Markdown source={section.description} />
        </div>
      )}
      {section.notes && (
        <div className="mt-2 px-2 text-sm text-stone-700 dark:text-stone-300">
          <Markdown source={section.notes} />
        </div>
      )}
      {entries.length === 0 ? (
        <p className="mt-2 px-2 text-sm text-stone-600 dark:text-stone-400">Keine Reihen.</p>
      ) : (
        <>
          <div
            aria-hidden="true"
            className={`${COLS} mt-4 border-b border-stone-200 px-2 pb-2 text-xs font-bold tracking-wide text-stone-600 dark:border-stone-700 dark:text-stone-400`}
          >
            <span>Reihe</span>
            <span>Anweisung</span>
            <span className="text-right">{hasCounts && 'Maschen'}</span>
          </div>
          <ol className="divide-y divide-stone-100 dark:divide-stone-800">
            {entries.map(renderEntry)}
          </ol>
        </>
      )}
    </Card>
  )
}

function RoundMark() {
  return (
    <span className="mr-1 inline-block rounded-full bg-brand-50 px-1.5 text-[0.7rem] font-semibold text-brand-800 dark:bg-brand-950 dark:text-brand-200">
      Runde
    </span>
  )
}

function NoteLine({ text }: { text: string }) {
  return (
    <span className="mt-1 block break-words text-xs italic text-accent-800 dark:text-accent-200">
      Notiz: {text}
    </span>
  )
}
