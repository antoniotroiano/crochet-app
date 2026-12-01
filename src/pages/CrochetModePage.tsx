import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import type { Pattern, Progress } from '@/domain/pattern'
import { adjustFreeCounter, locateCurrent, nextRow, percentDone, prevRow } from '@/domain/progress'
import { emptyProgress } from '@/domain/pattern'
import { useOnline } from '@/hooks/useOnline'
import { usePattern } from '@/hooks/usePattern'
import { useProgressSync } from '@/hooks/useProgressSync'
import { useWakeLock } from '@/hooks/useWakeLock'

const MAX_UNDO = 50
const big = 'inline-flex items-center justify-center rounded-2xl font-semibold disabled:opacity-40'

export default function CrochetModePage() {
  const { id } = useParams()
  const { pattern, loading, error } = usePattern(id)

  if (loading)
    return (
      <Screen>
        <Loading />
      </Screen>
    )
  if (error) {
    return (
      <Screen>
        <ErrorNotice>{error}</ErrorNotice>
      </Screen>
    )
  }
  if (!pattern) {
    return (
      <Screen>
        <h1 className="text-2xl font-bold">Nicht gefunden</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung gibt es nicht (mehr).
        </p>
        <Link to="/" className={`${big} mt-4 min-h-14 bg-rose-600 px-6 text-white`}>
          Zur Liste
        </Link>
      </Screen>
    )
  }
  return <Counter pattern={pattern} />
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-stone-50 dark:bg-stone-950 p-4 text-stone-900 dark:text-stone-100">
      {children}
    </main>
  )
}

function Counter({ pattern }: { pattern: Pattern }) {
  useWakeLock()
  const online = useOnline()
  const { progress, setProgress, saving, error } = useProgressSync(pattern)
  const [history, setHistory] = useState<Progress[]>([])
  const [confirmReset, setConfirmReset] = useState(false)

  const position = locateCurrent(pattern, progress)
  const finished = progress.status === 'fertig'
  const percent = percentDone(pattern, progress)

  /** Zeilenaktion: alten Stand für „Rückgängig“ merken, neuen Stand setzen. */
  function act(next: Progress) {
    if (next === progress) return
    setHistory((h) => [...h.slice(-(MAX_UNDO - 1)), progress])
    setProgress(next)
  }
  function undo() {
    const last = history[history.length - 1]
    if (!last) return
    setHistory(history.slice(0, -1))
    // Der freie Zähler gehört nicht zur Rückgängig-Liste: aktuellen Zählerstand behalten.
    setProgress({ ...last, freeCounter: progress.freeCounter })
  }
  function reset() {
    act(emptyProgress())
    setConfirmReset(false)
  }

  if (!position) {
    return (
      <Screen>
        <Link
          to={`/pattern/${pattern.id}`}
          className="inline-flex min-h-11 items-center text-sm text-rose-700 dark:text-rose-300"
        >
          ← Zurück zur Anleitung
        </Link>
        <h1 className="mt-4 text-2xl font-bold">{pattern.title}</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung hat noch keine Reihen.
        </p>
        <Link
          to={`/pattern/${pattern.id}/edit`}
          className={`${big} mt-4 min-h-14 bg-rose-600 px-6 text-white`}
        >
          Im Editor bearbeiten
        </Link>
      </Screen>
    )
  }

  const { section, row, repeat, repeatDone, next, index, total } = position
  const repeatShown = Math.min(repeatDone + 1, repeat)

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-stone-50 dark:bg-stone-950 text-stone-900 dark:text-stone-100">
      <header className="space-y-2 border-b border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-3">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={`/pattern/${pattern.id}`}
            className="inline-flex min-h-11 items-center text-sm text-rose-700 dark:text-rose-300"
          >
            ← Beenden
          </Link>
          <p className="min-w-0 truncate text-sm font-medium">{pattern.title}</p>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex min-h-11 items-center text-sm text-stone-600 dark:text-stone-400"
          >
            Zurücksetzen
          </button>
        </div>
        <div className="flex items-center gap-3 text-xs text-stone-500 dark:text-stone-400">
          <div
            role="progressbar"
            aria-label="Fortschritt"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 flex-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
          >
            <div className="h-full bg-rose-500" style={{ width: `${percent}%` }} />
          </div>
          <span>{percent} %</span>
          <span>
            Reihe {index + 1} von {total}
          </span>
        </div>
        {!online && (
          <p
            role="status"
            className="rounded bg-amber-100 dark:bg-amber-900 px-2 py-1 text-xs text-amber-900 dark:text-amber-100"
          >
            Offline – dein Stand wird synchronisiert, sobald wieder Netz da ist.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="rounded bg-red-50 dark:bg-red-950 px-2 py-1 text-xs text-red-800 dark:text-red-200"
          >
            {error}
          </p>
        )}
      </header>

      {confirmReset && (
        <div
          role="alertdialog"
          aria-label="Zurücksetzen bestätigen"
          className="m-3 rounded-xl bg-red-50 dark:bg-red-950 p-4"
        >
          <p className="text-sm text-red-900 dark:text-red-100">
            Fortschritt wirklich zurücksetzen? Alle Reihen und der Zähler beginnen von vorn.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={reset}
              className={`${big} min-h-12 flex-1 bg-red-700 px-4 text-white`}
            >
              Ja, zurücksetzen
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className={`${big} min-h-12 flex-1 border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-4`}
            >
              Abbrechen
            </button>
          </div>
        </div>
      )}

      <main className="flex flex-1 flex-col gap-4 p-4">
        {finished && (
          <p
            role="status"
            className="rounded-xl bg-emerald-100 dark:bg-emerald-900 p-4 text-center text-lg font-semibold text-emerald-900 dark:text-emerald-100"
          >
            Geschafft! Die Anleitung ist fertig.
          </p>
        )}

        <section
          aria-label="Aktuelle Reihe"
          className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-5 text-center"
        >
          <p className="text-sm text-stone-500 dark:text-stone-400">
            {section.title || 'Ohne Titel'}
          </p>
          <p className="mt-2 text-4xl font-bold text-rose-700 dark:text-rose-300">{row.label}</p>
          <p className="mt-3 break-words text-2xl leading-snug">{row.instruction}</p>
          {row.stitchCount !== undefined && (
            <p className="mt-3 text-lg text-stone-600 dark:text-stone-400">
              = {row.stitchCount} Maschen
            </p>
          )}
          {repeat > 1 && (
            <p className="mt-3 inline-block rounded-full bg-rose-50 dark:bg-rose-950 px-4 py-1 text-lg font-medium text-rose-800 dark:text-rose-200">
              Wiederholung {repeatShown} von {repeat}
            </p>
          )}
        </section>

        {next && !finished && (
          <p className="text-center text-sm text-stone-500 dark:text-stone-400">
            Danach:{' '}
            <span className="font-medium text-stone-700 dark:text-stone-300">{next.row.label}</span>{' '}
            – {next.row.instruction}
            {next.section.id !== section.id && ` (${next.section.title || 'nächster Abschnitt'})`}
          </p>
        )}

        <section
          aria-label="Zähler"
          className="rounded-2xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4"
        >
          <p className="text-center text-sm text-stone-500 dark:text-stone-400">Maschen zählen</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <button
              type="button"
              aria-label="Zähler minus eins"
              disabled={progress.freeCounter === 0}
              onClick={() => setProgress(adjustFreeCounter(progress, -1))}
              className={`${big} size-16 border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-3xl`}
            >
              −
            </button>
            <output aria-label="Zählerstand" className="text-5xl font-bold tabular-nums">
              {progress.freeCounter}
            </output>
            <button
              type="button"
              aria-label="Zähler plus eins"
              onClick={() => setProgress(adjustFreeCounter(progress, 1))}
              className={`${big} size-16 bg-stone-800 dark:bg-stone-600 text-3xl text-white`}
            >
              +
            </button>
          </div>
          <button
            type="button"
            disabled={progress.freeCounter === 0}
            onClick={() => setProgress({ ...progress, freeCounter: 0 })}
            className="mt-2 inline-flex min-h-11 w-full items-center justify-center text-sm text-stone-600 dark:text-stone-400 disabled:opacity-40"
          >
            Zähler zurücksetzen
          </button>
        </section>
      </main>

      <footer className="sticky bottom-0 space-y-2 border-t border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-3">
        <button
          type="button"
          disabled={finished}
          onClick={() => act(nextRow(pattern, progress))}
          className={`${big} min-h-20 w-full bg-rose-600 text-2xl text-white`}
        >
          Fertig / Weiter
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => act(prevRow(pattern, progress))}
            className={`${big} min-h-14 flex-1 border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-base`}
          >
            Zurück
          </button>
          <button
            type="button"
            disabled={history.length === 0}
            onClick={undo}
            className={`${big} min-h-14 flex-1 border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-base`}
          >
            Rückgängig
          </button>
        </div>
        <p className="text-center text-xs text-stone-400 dark:text-stone-500" aria-live="polite">
          {saving ? 'Speichere …' : 'Gespeichert'}
        </p>
      </footer>
    </div>
  )
}
