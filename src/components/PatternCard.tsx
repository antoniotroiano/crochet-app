import YarnBall from '@/components/ui/YarnBall'
import { Link } from 'react-router-dom'
import { Chip, type ChipTone } from '@/components/ui/Chip'
import { categoryTone } from './categoryTone'
import type { Pattern, ProgressStatus } from '@/domain/pattern'
import { percentDone } from '@/domain/progress'

const STATUS_LABEL: Record<ProgressStatus, string> = {
  offen: 'Offen',
  in_arbeit: 'In Arbeit',
  fertig: 'Gehäkelt',
}

const STATUS_TONE: Record<ProgressStatus, ChipTone> = {
  offen: 'neutral',
  in_arbeit: 'amber',
  fertig: 'emerald',
}

export { STATUS_LABEL }

/** „3× gehäkelt“ bzw. „Gehäkelt“, wenn die Zahl der Durchgänge unbekannt ist (ältere Daten). */
export function runsText(progress: Pattern['progress']): string {
  return `${progress.completedRuns ?? 1}× gehäkelt`
}

export function lastCompletedText(progress: Pattern['progress']): string | undefined {
  return progress.lastCompletedAt === undefined
    ? undefined
    : new Date(progress.lastCompletedAt).toLocaleDateString('de-DE')
}

export default function PatternCard({ pattern }: { pattern: Pattern }) {
  const percent = Math.round(percentDone(pattern, pattern.progress))
  /** Am Desktop: Foto als 16:9-Fläche, ohne Foto nur ein schmaler Farbstreifen (sonst viel leeres Beige). */
  const shape = 'size-20 shrink-0 rounded-2xl lg:w-full lg:rounded-none lg:rounded-t-3xl'
  const size = pattern.coverThumb ? `${shape} lg:aspect-video lg:h-auto` : `${shape} lg:h-16`
  return (
    <li>
      <Link
        to={`/pattern/${pattern.id}`}
        className="flex h-full gap-4 overflow-hidden rounded-3xl bg-white p-3 shadow-soft transition-shadow duration-150 hover:shadow-lift lg:flex-col lg:gap-0 lg:p-0 dark:bg-stone-900 dark:shadow-none dark:ring-1 dark:ring-stone-800 dark:hover:ring-brand-700"
      >
        {pattern.coverThumb ? (
          <img
            src={pattern.coverThumb}
            alt=""
            className={`${size} bg-stone-100 object-cover dark:bg-stone-800`}
          />
        ) : (
          <div
            aria-hidden="true"
            className={`${size} flex items-center justify-center ${categoryTone(pattern.category)}`}
          >
            <YarnBall size={36} />
          </div>
        )}
        <div className="min-w-0 flex-1 py-1 pr-1 lg:p-4">
          <div className="flex items-start justify-between gap-2">
            <h2 className="min-w-0 break-words text-lg font-extrabold leading-snug">
              {pattern.title}
            </h2>
            {pattern.progress.status !== 'offen' && (
              <Chip tone={STATUS_TONE[pattern.progress.status]} className="shrink-0">
                {STATUS_LABEL[pattern.progress.status]}
              </Chip>
            )}
          </div>
          {pattern.category && (
            <p className="mt-0.5 text-sm text-stone-600 dark:text-stone-400">{pattern.category}</p>
          )}
          {pattern.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1" aria-label="Tags">
              {pattern.tags.map((t) => (
                <li key={t}>
                  <Chip>{t}</Chip>
                </li>
              ))}
            </ul>
          )}
          {pattern.progress.status === 'fertig' ? (
            <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
              {runsText(pattern.progress)}
              {lastCompletedText(pattern.progress) &&
                ` · zuletzt ${lastCompletedText(pattern.progress)}`}
            </p>
          ) : pattern.progress.status === 'offen' ? (
            <p className="mt-3 text-xs text-stone-600 dark:text-stone-400">
              Geändert {new Date(pattern.updatedAt).toLocaleDateString('de-DE')}
            </p>
          ) : (
            <div className="mt-3 flex items-center gap-3 text-xs text-stone-600 dark:text-stone-400">
              <div
                role="progressbar"
                aria-label="Fortschritt"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
              >
                <div
                  className="h-full bg-brand-500 transition-[width] duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>
              <span>{percent} %</span>
              <span>Geändert {new Date(pattern.updatedAt).toLocaleDateString('de-DE')}</span>
            </div>
          )}
        </div>
      </Link>
    </li>
  )
}
