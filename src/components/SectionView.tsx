import type { Progress, Section } from '@/domain/pattern'
import Markdown from './Markdown'

interface Props {
  section: Section
  progress: Progress
}

export default function SectionView({ section, progress }: Props) {
  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <h2 className="text-lg font-semibold">{section.title || 'Ohne Titel'}</h2>
      {section.notes && (
        <div className="mt-2 text-sm text-stone-700">
          <Markdown source={section.notes} />
        </div>
      )}
      {section.rows.length === 0 ? (
        <p className="mt-2 text-sm text-stone-500">Keine Reihen.</p>
      ) : (
        <ol className="mt-3 divide-y divide-stone-100">
          {section.rows.map((row) => {
            const done = progress.doneRowIds.includes(row.id)
            const current = progress.rowId === row.id && !done
            return (
              <li
                key={row.id}
                aria-current={current ? 'step' : undefined}
                className={`flex gap-3 py-2 ${done ? 'text-stone-400' : ''} ${
                  current ? 'rounded-lg bg-rose-50 px-2' : ''
                }`}
              >
                <span className={`w-16 shrink-0 font-semibold ${done ? 'line-through' : ''}`}>
                  {row.label}
                </span>
                <span className="min-w-0 flex-1">
                  <span className={`break-words ${done ? 'line-through' : ''}`}>
                    {row.instruction}
                  </span>
                  <span className="mt-0.5 block text-xs text-stone-500">
                    {row.repeat && row.repeat > 1 && <span>{row.repeat}× wiederholen</span>}
                    {row.repeat && row.repeat > 1 && row.stitchCount !== undefined && ' · '}
                    {row.stitchCount !== undefined && <span>{row.stitchCount} Maschen</span>}
                  </span>
                </span>
                {done && <span className="sr-only">erledigt</span>}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
