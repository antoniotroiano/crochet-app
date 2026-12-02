import { useState, type CSSProperties } from 'react'
import { Check, Play } from 'lucide-react'
import type { Progress, Section } from '@/domain/pattern'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import Markdown from './Markdown'

interface Props {
  section: Section
  progress: Progress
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
function labelColumn(section: Section): string {
  const longest = Math.max(0, ...section.rows.map((r) => r.label.trim().length))
  return `clamp(3.25rem, ${longest + 1}ch, 35%)`
}

export default function SectionView({ section, progress, onSelectRow }: Props) {
  /** Angetippte Reihe: erst „Hier weiter“ ändert den Fortschritt. */
  const [picked, setPicked] = useState<string>()
  // Ohne Maschenzahlen (z. B. Näh- oder Fertigstellungsschritte) bleibt nur Platz fürs Häkchen,
  // damit die Anweisung auf dem Handy nicht unnötig schmal wird.
  const hasCounts = section.rows.some((r) => r.stitchCount !== undefined)
  return (
    <Card
      as="section"
      className="px-3 sm:px-5"
      style={
        {
          '--label-col': labelColumn(section),
          '--count-col': hasCounts ? '3.5rem' : '1rem',
        } as CSSProperties
      }
    >
      <h2 className="flex flex-wrap items-center gap-2 px-2 text-xl">
        {section.title || 'Ohne Titel'}
        {section.repeat && section.repeat > 1 && (
          <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-bold text-accent-800 dark:bg-accent-900 dark:text-accent-200">
            {section.repeat}× häkeln
          </span>
        )}
      </h2>
      {section.notes && (
        <div className="mt-2 px-2 text-sm text-stone-700 dark:text-stone-300">
          <Markdown source={section.notes} />
        </div>
      )}
      {section.rows.length === 0 ? (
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
            {section.rows.map((row) => {
              // Nach einem fertigen Durchgang bleibt die Anleitung sauber lesbar (ohne Haken).
              const done = progress.status !== 'fertig' && progress.doneRowIds.includes(row.id)
              const current = progress.rowId === row.id && !done
              const content = (
                <>
                  <span
                    className={`min-w-0 font-bold [overflow-wrap:anywhere] ${done ? 'line-through' : ''}`}
                  >
                    {row.label}
                  </span>
                  <span className="min-w-0">
                    <span className={`break-words ${done ? 'line-through' : ''}`}>
                      {row.instruction}
                    </span>
                    {row.repeat && row.repeat > 1 && (
                      <span className="mt-0.5 block text-xs font-semibold text-accent-800 dark:text-accent-200">
                        {row.repeat}× wiederholen
                      </span>
                    )}
                    {progress.rowNotes?.[row.id] && (
                      <span className="mt-1 block break-words text-xs italic text-accent-800 dark:text-accent-200">
                        Notiz: {progress.rowNotes[row.id]}
                      </span>
                    )}
                  </span>
                  <span className="text-right tabular-nums text-stone-700 dark:text-stone-300">
                    {row.stitchCount !== undefined && (
                      <>
                        {row.stitchCount}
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
                </>
              )
              return (
                <li
                  key={row.id}
                  aria-current={current ? 'step' : undefined}
                  className={`rounded-2xl px-2 ${
                    done ? 'text-stone-600 dark:text-stone-400' : ''
                  } ${current ? 'bg-brand-100 dark:bg-brand-950' : ''}`}
                >
                  {onSelectRow ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={picked === row.id}
                        onClick={() => setPicked(picked === row.id ? undefined : row.id)}
                        className={`${COLS} min-h-11 w-full py-2.5 text-left`}
                      >
                        <span className="sr-only">Reihe wählen: </span>
                        {content}
                      </button>
                      {picked === row.id && (
                        <Button
                          variant="primary"
                          block
                          className="mb-2"
                          onClick={() => {
                            setPicked(undefined)
                            onSelectRow(row.id)
                          }}
                        >
                          <Play size={18} aria-hidden="true" />
                          Hier weiter häkeln
                        </Button>
                      )}
                    </>
                  ) : (
                    <div className={`${COLS} py-2.5`}>{content}</div>
                  )}
                </li>
              )
            })}
          </ol>
        </>
      )}
    </Card>
  )
}
