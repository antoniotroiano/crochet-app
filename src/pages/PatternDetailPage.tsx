import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ImageGallery from '@/components/ImageGallery'
import ExportMenu from '@/components/ExportMenu'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import { useToast } from '@/components/ui/toast-context'
import Markdown from '@/components/Markdown'
import { STATUS_LABEL } from '@/components/PatternCard'
import SectionView from '@/components/SectionView'
import { countRows, type Difficulty } from '@/domain/pattern'
import { percentDone, setCurrentRow } from '@/domain/progress'
import { deletePattern, updateProgress } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePattern } from '@/hooks/usePattern'
import { awaitIfOnline } from '@/lib/online'

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  anfaenger: 'Anfänger',
  mittel: 'Mittel',
  fortgeschritten: 'Fortgeschritten',
}

const btn = 'inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium'

export default function PatternDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pattern, loading, error } = usePattern(id)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const toast = useToast()

  if (loading) return <Loading />
  if (error) {
    return <ErrorNotice>{error}</ErrorNotice>
  }
  if (!pattern) {
    return (
      <section>
        <h1 className="text-2xl font-bold">Nicht gefunden</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung gibt es nicht (mehr).
        </p>
        <Link to="/" className={`${btn} mt-4 bg-rose-600 text-white`}>
          Zur Liste
        </Link>
      </section>
    )
  }

  async function remove() {
    if (!user || !pattern) return
    try {
      await awaitIfOnline(deletePattern(user.uid, pattern.id))
      navigate('/', { replace: true })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.')
    }
  }

  /** Setzt den Fortschritt sofort und bietet „Rückgängig“ an (alter Stand wird zurückgeschrieben). */
  async function selectRow(rowId: string) {
    if (!user || !pattern) return
    const { uid } = user
    const patternId = pattern.id
    const before = pattern.progress
    const label = pattern.sections.flatMap((s) => s.rows).find((r) => r.id === rowId)?.label
    try {
      await awaitIfOnline(updateProgress(uid, patternId, setCurrentRow(pattern, before, rowId)))
      toast.show({
        message: label ? `Aktuelle Reihe: ${label}` : 'Fortschritt geändert.',
        duration: 8000,
        action: {
          label: 'Rückgängig',
          onClick: () =>
            void awaitIfOnline(updateProgress(uid, patternId, before)).catch((e: unknown) =>
              toast.error(e instanceof Error ? e.message : 'Rückgängig fehlgeschlagen.'),
            ),
        },
      })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.')
    }
  }

  const percent = Math.round(percentDone(pattern, pattern.progress))
  const meta: [string, string | undefined][] = [
    ['Kategorie', pattern.category],
    ['Schwierigkeit', pattern.difficulty ? DIFFICULTY_LABEL[pattern.difficulty] : undefined],
    ['Nadelstärke', pattern.hookSize],
    ['Garn', pattern.yarn],
    ['Maschenprobe', pattern.gauge],
    ['Status', `${STATUS_LABEL[pattern.progress.status]} (${percent} %)`],
  ]
  const abbreviations = Object.entries(pattern.abbreviations ?? {})

  return (
    <article className="space-y-4">
      <header>
        <Link
          to="/"
          className="inline-flex min-h-11 items-center text-sm text-rose-700 dark:text-rose-300"
        >
          ← Alle Anleitungen
        </Link>
        <h1 className="break-words text-2xl font-bold">{pattern.title}</h1>
        {pattern.tags.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1" aria-label="Tags">
            {pattern.tags.map((t) => (
              <li
                key={t}
                className="rounded-full bg-rose-50 dark:bg-rose-950 px-2 py-0.5 text-xs text-rose-800 dark:text-rose-200"
              >
                {t}
              </li>
            ))}
          </ul>
        )}
      </header>

      <div className="flex flex-wrap gap-2">
        <Link
          to={`/pattern/${pattern.id}/edit`}
          className={`${btn} border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300`}
        >
          Bearbeiten
        </Link>
        {countRows(pattern) > 0 ? (
          <Link to={`/pattern/${pattern.id}/crochet`} className={`${btn} bg-rose-600 text-white`}>
            {pattern.progress.status === 'in_arbeit' ? 'Weiter häkeln' : 'Häkelmodus starten'}
          </Link>
        ) : (
          <button
            type="button"
            disabled
            title="Die Anleitung hat noch keine Reihen"
            className={`${btn} bg-rose-600 text-white disabled:opacity-50`}
          >
            Häkelmodus starten
          </button>
        )}
        <ExportMenu pattern={pattern} />
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          className={`${btn} border border-red-300 dark:border-red-700 bg-white dark:bg-stone-900 text-red-700 dark:text-red-300`}
        >
          Löschen
        </button>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Anleitung löschen?"
        confirmLabel="Endgültig löschen"
        onConfirm={() => {
          setConfirmDelete(false)
          void remove()
        }}
        onCancel={() => setConfirmDelete(false)}
      >
        „{pattern.title}“ wirklich löschen? Das kann nicht rückgängig gemacht werden.
      </ConfirmDialog>

      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4 text-sm">
        {meta.map(
          ([label, value]) =>
            value && (
              <div key={label} className="contents">
                <dt className="text-stone-500 dark:text-stone-400">{label}</dt>
                <dd className="break-words">{value}</dd>
              </div>
            ),
        )}
        {pattern.materials.length > 0 && (
          <div className="contents">
            <dt className="text-stone-500 dark:text-stone-400">Material</dt>
            <dd>
              <ul className="list-disc pl-4">
                {pattern.materials.map((m, i) => (
                  <li key={`${m}-${i}`}>{m}</li>
                ))}
              </ul>
            </dd>
          </div>
        )}
      </dl>

      <ImageGallery patternId={pattern.id} coverImageId={pattern.coverImageId} />

      {pattern.description && <Markdown source={pattern.description} />}

      {abbreviations.length > 0 && (
        <details className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
          <summary className="min-h-11 cursor-pointer font-medium">Abkürzungen</summary>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            {abbreviations.map(([short, long]) => (
              <div key={short} className="contents">
                <dt className="font-semibold">{short}</dt>
                <dd>{long}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}

      {pattern.sections.map((s) => (
        <SectionView
          key={s.id}
          section={s}
          progress={pattern.progress}
          onSelectRow={(rowId) => void selectRow(rowId)}
        />
      ))}

      {pattern.notes && (
        <section className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
          <h2 className="text-lg font-semibold">Notizen</h2>
          <div className="mt-2">
            <Markdown source={pattern.notes} />
          </div>
        </section>
      )}
    </article>
  )
}
