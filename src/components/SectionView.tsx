import { useState } from 'react'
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

export default function SectionView({ section, progress, onSelectRow }: Props) {
  /** Angetippte Reihe: erst „Hier weiter“ ändert den Fortschritt. */
  const [picked, setPicked] = useState<string>()
  return (
    <Card as="section">
      <h2 className="text-lg font-semibold">
        {section.title || 'Ohne Titel'}
        {section.repeat && section.repeat > 1 && (
          <span className="ml-2 text-sm font-normal text-stone-600 dark:text-stone-400">
            {section.repeat}× häkeln
          </span>
        )}
      </h2>
      {section.notes && (
        <div className="mt-2 text-sm text-stone-700 dark:text-stone-300">
          <Markdown source={section.notes} />
        </div>
      )}
      {section.rows.length === 0 ? (
        <p className="mt-2 text-sm text-stone-600 dark:text-stone-400">Keine Reihen.</p>
      ) : (
        <ol className="mt-3 divide-y divide-stone-100 dark:divide-stone-800">
          {section.rows.map((row) => {
            // Nach einem fertigen Durchgang bleibt die Anleitung sauber lesbar (ohne Haken).
            const done = progress.status !== 'fertig' && progress.doneRowIds.includes(row.id)
            const current = progress.rowId === row.id && !done
            const content = (
              <>
                <span className={`w-16 shrink-0 font-semibold ${done ? 'line-through' : ''}`}>
                  {row.label}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`break-words ${done ? 'line-through' : ''}`}>
                    {row.instruction}
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-600 dark:text-stone-400">
                    {row.repeat && row.repeat > 1 && <span>{row.repeat}× wiederholen</span>}
                    {row.repeat && row.repeat > 1 && row.stitchCount !== undefined && ' · '}
                    {row.stitchCount !== undefined && <span>{row.stitchCount} Maschen</span>}
                  </span>
                  {progress.rowNotes?.[row.id] && (
                    <span className="mt-1 block break-words text-xs italic text-accent-800 dark:text-accent-200">
                      Notiz: {progress.rowNotes[row.id]}
                    </span>
                  )}
                </span>
                {done && (
                  <>
                    <Check
                      size={18}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400"
                    />
                    <span className="sr-only">erledigt</span>
                  </>
                )}
              </>
            )
            return (
              <li
                key={row.id}
                aria-current={current ? 'step' : undefined}
                className={`rounded-lg px-2 py-1 ${done ? 'text-stone-600 dark:text-stone-400' : ''} ${
                  current ? 'bg-brand-50 dark:bg-brand-950' : ''
                }`}
              >
                {onSelectRow ? (
                  <>
                    <button
                      type="button"
                      aria-expanded={picked === row.id}
                      onClick={() => setPicked(picked === row.id ? undefined : row.id)}
                      className="flex min-h-11 w-full gap-3 py-1 text-left"
                    >
                      <span className="sr-only">Reihe wählen: </span>
                      {content}
                    </button>
                    {picked === row.id && (
                      <Button
                        variant="primary"
                        block
                        className="mb-1"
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
                  <div className="flex gap-3 py-1">{content}</div>
                )}
              </li>
            )
          })}
        </ol>
      )}
    </Card>
  )
}
