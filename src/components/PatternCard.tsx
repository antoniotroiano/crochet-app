import { Link } from 'react-router-dom'
import type { Pattern, ProgressStatus } from '@/domain/pattern'
import { percentDone } from '@/domain/progress'

const STATUS_LABEL: Record<ProgressStatus, string> = {
  offen: 'Offen',
  in_arbeit: 'In Arbeit',
  fertig: 'Fertig',
}

const STATUS_CLASS: Record<ProgressStatus, string> = {
  offen: 'bg-stone-100 text-stone-700',
  in_arbeit: 'bg-amber-100 text-amber-800',
  fertig: 'bg-emerald-100 text-emerald-800',
}

export { STATUS_LABEL }

export default function PatternCard({ pattern }: { pattern: Pattern }) {
  const percent = Math.round(percentDone(pattern, pattern.progress))
  return (
    <li>
      <Link
        to={`/pattern/${pattern.id}`}
        className="flex gap-3 rounded-xl border border-stone-200 bg-white p-4 hover:border-rose-300"
      >
        {pattern.coverThumb && (
          <img
            src={pattern.coverThumb}
            alt=""
            className="size-20 shrink-0 rounded-lg bg-stone-100 object-cover"
          />
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-semibold">{pattern.title}</h2>
            <span
              className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_CLASS[pattern.progress.status]}`}
            >
              {STATUS_LABEL[pattern.progress.status]}
            </span>
          </div>
          {pattern.category && <p className="mt-0.5 text-sm text-stone-600">{pattern.category}</p>}
          {pattern.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1" aria-label="Tags">
              {pattern.tags.map((t) => (
                <li key={t} className="rounded-full bg-rose-50 px-2 py-0.5 text-xs text-rose-800">
                  {t}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex items-center gap-3 text-xs text-stone-500">
            <div
              role="progressbar"
              aria-label="Fortschritt"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200"
            >
              <div className="h-full bg-rose-500" style={{ width: `${percent}%` }} />
            </div>
            <span>{percent} %</span>
            <span>{new Date(pattern.updatedAt).toLocaleDateString('de-DE')}</span>
          </div>
        </div>
      </Link>
    </li>
  )
}
