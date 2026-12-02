import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PatternCard, { STATUS_LABEL } from '@/components/PatternCard'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { ListFilter, PenLine, Plus, Search, Sparkles, Upload } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { IconTile, type TileTone } from '@/components/ui/IconTile'
import { Input, Select } from '@/components/ui/Input'
import Loading from '@/components/ui/Loading'
import TagFilter from '@/components/TagFilter'
import { progressStatusSchema, type ProgressStatus } from '@/domain/pattern'
import { collectTags, filterPatterns, sortPatterns, type SortKey } from '@/domain/search'
import { usePatterns } from '@/hooks/usePatterns'

const QUICK_ADD: { to: string; label: string; tone: TileTone; icon: typeof PenLine }[] = [
  { to: '/new', label: 'Neu schreiben', tone: 'brand', icon: PenLine },
  { to: '/import', label: 'Mit KI erstellen', tone: 'accent', icon: Sparkles },
  { to: '/import', label: 'Importieren', tone: 'dusk', icon: Upload },
]

export default function PatternListPage() {
  const { patterns, trashed, loading, error } = usePatterns()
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
      <header>
        <h1 className="text-3xl">Meine Anleitungen</h1>
        <p className="mt-1 text-stone-600 dark:text-stone-400">
          {patterns.length > 0
            ? 'Wähle eine Anleitung oder lege eine neue an.'
            : 'Hier sammelst du alles, was du häkeln willst.'}
        </p>
      </header>

      <nav aria-label="Neue Anleitung anlegen" className="mt-5 grid grid-cols-3 gap-3">
        {QUICK_ADD.map(({ to, label, tone, icon: Icon }) => (
          <Link
            key={label}
            to={to}
            className="flex min-h-24 flex-col items-center justify-center gap-2 rounded-3xl bg-white p-3 text-center text-sm font-bold shadow-soft transition-shadow duration-150 hover:shadow-lift dark:bg-stone-900 dark:shadow-none dark:ring-1 dark:ring-stone-800"
          >
            <IconTile tone={tone}>
              <Icon size={22} aria-hidden="true" />
            </IconTile>
            {label}
          </Link>
        ))}
      </nav>

      {error && <ErrorNotice className="mt-3">{error}</ErrorNotice>}
      {loading && <Loading />}

      {!loading && !error && patterns.length === 0 && (
        <Card className="mt-6 p-6 text-center">
          <p className="font-bold text-stone-700 dark:text-stone-300">Noch keine Anleitungen.</p>
          <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
            Starte oben mit einer eigenen Anleitung oder importiere eine Datei.
          </p>
        </Card>
      )}

      {patterns.length > 0 && (
        <>
          <div className="mt-5 flex gap-2">
            <div className="relative min-w-0 flex-1">
              <Search
                size={18}
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-stone-500"
              />
              <Input
                type="search"
                aria-label="Anleitungen durchsuchen"
                placeholder="Suchen …"
                value={query}
                onChange={(e) => update({ q: e.target.value || undefined })}
                className="rounded-full pl-11 shadow-soft"
              />
            </div>
            <Button
              aria-expanded={filtersOpen}
              aria-controls="list-filters"
              onClick={() => setFiltersOpen((o) => !o)}
              className="shrink-0 sm:hidden"
            >
              <ListFilter size={18} aria-hidden="true" />
              Filter
              {activeFilters > 0 && (
                <span
                  aria-label={`${activeFilters} aktiv`}
                  className="inline-flex size-5 items-center justify-center rounded-full bg-brand-600 text-xs text-white"
                >
                  {activeFilters}
                </span>
              )}
            </Button>
          </div>
          {/* Unter sm einklappbar, ab sm immer sichtbar. */}
          <div
            id="list-filters"
            className={`grid transition-[grid-template-rows] duration-200 sm:grid-rows-[1fr] ${
              filtersOpen ? 'grid-rows-[1fr]' : 'max-sm:invisible grid-rows-[0fr]'
            }`}
          >
            <div className="min-h-0 overflow-hidden sm:overflow-visible">
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Select
                  aria-label="Status filtern"
                  value={status ?? ''}
                  onChange={(e) => update({ status: e.target.value || undefined })}
                >
                  <option value="">Alle Status</option>
                  {progressStatusSchema.options.map((s) => (
                    <option key={s} value={s}>
                      {STATUS_LABEL[s]}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Sortierung"
                  value={sort}
                  onChange={(e) =>
                    update({ sort: e.target.value === 'title' ? 'title' : undefined })
                  }
                >
                  <option value="updated">Zuletzt geändert</option>
                  <option value="title">Titel</option>
                </Select>
              </div>
              <div className="mt-3">
                <TagFilter tags={allTags} selected={selectedTags} onToggle={toggleTag} />
              </div>
            </div>
          </div>

          <p className="mt-3 text-sm text-stone-600 dark:text-stone-400" role="status">
            {visible.length} von {patterns.length} Anleitungen
            {hasFilter && (
              <>
                {' · '}
                <button
                  type="button"
                  className="min-h-11 text-brand-700 dark:text-brand-300 underline"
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
            <ul className="mt-2 space-y-3 lg:grid lg:grid-cols-2 lg:gap-4 lg:space-y-0 xl:grid-cols-3">
              {visible.map((p) => (
                <PatternCard key={p.id} pattern={p} />
              ))}
            </ul>
          )}
        </>
      )}

      {trashed.length > 0 && (
        <p className="mt-6 text-center text-sm">
          <Link
            to="/trash"
            className="inline-flex min-h-11 items-center text-stone-600 underline dark:text-stone-400"
          >
            Papierkorb ({trashed.length})
          </Link>
        </p>
      )}

      <Link
        to="/new"
        aria-label="Neue Anleitung"
        className="fixed right-4 bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-30 inline-flex size-14 typing:hidden items-center justify-center rounded-full bg-brand-600 text-white shadow-lift sm:hidden"
      >
        <Plus size={28} aria-hidden="true" />
      </Link>
    </section>
  )
}
