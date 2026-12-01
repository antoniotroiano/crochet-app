import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PatternCard, { STATUS_LABEL } from '@/components/PatternCard'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { FilterIcon, PlusIcon } from '@/components/ui/icons'
import Loading from '@/components/ui/Loading'
import TagFilter from '@/components/TagFilter'
import { progressStatusSchema, type ProgressStatus } from '@/domain/pattern'
import { collectTags, filterPatterns, sortPatterns, type SortKey } from '@/domain/search'
import { usePatterns } from '@/hooks/usePatterns'

// Ohne `display`, damit `hidden sm:inline-flex` greift; Aufrufer ergänzen `inline-flex`.
const buttonClass = 'min-h-11 items-center justify-center rounded-lg px-4 text-sm font-medium'
const fieldClass =
  'min-h-11 rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-3 text-base sm:text-sm'

export default function PatternListPage() {
  const { patterns, loading, error } = usePatterns()
  const [params, setParams] = useSearchParams()
  const [filtersOpen, setFiltersOpen] = useState(() => params.has('status') || params.has('tags'))

  const query = params.get('q') ?? ''
  const selectedTags = useMemo(
    () => (params.get('tags') ?? '').split(',').filter(Boolean),
    [params],
  )
  const parsedStatus = progressStatusSchema.safeParse(params.get('status'))
  const status: ProgressStatus | undefined = parsedStatus.success ? parsedStatus.data : undefined
  const sort: SortKey = params.get('sort') === 'title' ? 'title' : 'updated'

  function update(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next, { replace: true })
  }

  function toggleTag(tag: string) {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag]
    update({ tags: next.join(',') || undefined })
  }

  const allTags = useMemo(() => collectTags(patterns), [patterns])
  const visible = useMemo(
    () => sortPatterns(filterPatterns(patterns, query, selectedTags, status), sort),
    [patterns, query, selectedTags, status, sort],
  )
  const activeFilters = selectedTags.length + (status ? 1 : 0)
  const hasFilter = query !== '' || selectedTags.length > 0 || status !== undefined

  return (
    <section className="pb-20 sm:pb-0">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">Meine Anleitungen</h1>
        <Link to="/new" className={`${buttonClass} hidden bg-rose-600 text-white sm:inline-flex`}>
          Neue Anleitung
        </Link>
      </div>

      {error && <ErrorNotice className="mt-3">{error}</ErrorNotice>}
      {loading && <Loading />}

      {!loading && !error && patterns.length === 0 && (
        <div className="mt-6 rounded-xl border border-dashed border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 p-6 text-center">
          <p className="text-stone-700 dark:text-stone-300">Noch keine Anleitungen.</p>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Schreibe eine eigene oder importiere eine Datei.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Link to="/new" className={`${buttonClass} inline-flex bg-rose-600 text-white`}>
              Neue Anleitung
            </Link>
            <Link
              to="/import"
              className={`${buttonClass} inline-flex border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-300`}
            >
              Importieren
            </Link>
          </div>
        </div>
      )}

      {patterns.length > 0 && (
        <>
          <div className="mt-4 flex gap-2">
            <input
              type="search"
              aria-label="Anleitungen durchsuchen"
              placeholder="Suchen …"
              value={query}
              onChange={(e) => update({ q: e.target.value || undefined })}
              className={`${fieldClass} min-w-0 flex-1`}
            />
            <button
              type="button"
              aria-expanded={filtersOpen}
              aria-controls="list-filters"
              onClick={() => setFiltersOpen((o) => !o)}
              className={`${fieldClass} inline-flex shrink-0 items-center gap-2 font-medium sm:hidden`}
            >
              <FilterIcon width={18} height={18} />
              Filter
              {activeFilters > 0 && (
                <span
                  aria-label={`${activeFilters} aktiv`}
                  className="inline-flex size-5 items-center justify-center rounded-full bg-rose-600 text-xs text-white"
                >
                  {activeFilters}
                </span>
              )}
            </button>
          </div>
          {/* Unter sm einklappbar, ab sm immer sichtbar. */}
          <div id="list-filters" className={`${filtersOpen ? 'block' : 'hidden'} sm:block`}>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <select
                aria-label="Status filtern"
                value={status ?? ''}
                onChange={(e) => update({ status: e.target.value || undefined })}
                className={fieldClass}
              >
                <option value="">Alle Status</option>
                {progressStatusSchema.options.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <select
                aria-label="Sortierung"
                value={sort}
                onChange={(e) => update({ sort: e.target.value === 'title' ? 'title' : undefined })}
                className={fieldClass}
              >
                <option value="updated">Zuletzt geändert</option>
                <option value="title">Titel</option>
              </select>
            </div>
            <div className="mt-3">
              <TagFilter tags={allTags} selected={selectedTags} onToggle={toggleTag} />
            </div>
          </div>

          <p className="mt-3 text-sm text-stone-500 dark:text-stone-400" role="status">
            {visible.length} von {patterns.length} Anleitungen
            {hasFilter && (
              <>
                {' · '}
                <button
                  type="button"
                  className="min-h-11 text-rose-700 dark:text-rose-300 underline"
                  onClick={() => setParams({}, { replace: true })}
                >
                  Filter zurücksetzen
                </button>
              </>
            )}
          </p>

          {visible.length === 0 ? (
            <p className="mt-4 text-stone-600 dark:text-stone-400">
              Keine Anleitung passt zu den Filtern.
            </p>
          ) : (
            <ul className="mt-2 space-y-3">
              {visible.map((p) => (
                <PatternCard key={p.id} pattern={p} />
              ))}
            </ul>
          )}
        </>
      )}

      <Link
        to="/new"
        aria-label="Neue Anleitung"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 inline-flex size-14 items-center justify-center rounded-full bg-rose-600 text-white shadow-lg sm:hidden"
      >
        <PlusIcon width={28} height={28} />
      </Link>
    </section>
  )
}
