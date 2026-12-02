import { useState, type ReactNode } from 'react'
import {
  ArrowLeft,
  Download,
  FileText,
  History,
  Pencil,
  Play,
  Ruler,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ImageGallery from '@/components/ImageGallery'
import { Button, ButtonLink } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { IconTile, type TileTone } from '@/components/ui/IconTile'
import YarnBall from '@/components/ui/YarnBall'
import { Chip } from '@/components/ui/Chip'
import Menu from '@/components/ui/Menu'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import { useToast } from '@/components/ui/toast-context'
import Markdown from '@/components/Markdown'
import { lastCompletedText, STATUS_LABEL } from '@/components/PatternCard'
import SectionView from '@/components/SectionView'
import { PatternFacts, PatternLinks, SizePicker } from '@/components/PatternFacts'
import { countRows, type Difficulty } from '@/domain/pattern'
import {
  cleanProgress,
  locateCurrent,
  percentDone,
  setCurrentRow,
  startNewRun,
} from '@/domain/progress'
import { activeSize, counterSections } from '@/domain/structure'
import { restorePattern, trashPattern, updateProgress } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePattern } from '@/hooks/usePattern'
import { useImageData } from '@/hooks/useImageData'
import { usePatternImages } from '@/hooks/usePatternImages'
import { TRASH_DAYS, trashDaysLeft } from '@/domain/trash'
import { exportJson } from '@/io/exportJson'
import { exportMarkdown } from '@/io/exportMarkdown'
import { downloadTextFile, safeFileName } from '@/lib/download'
import { awaitIfOnline } from '@/lib/online'

const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  anfaenger: 'Anfänger',
  mittel: 'Mittel',
  fortgeschritten: 'Fortgeschritten',
}

export default function PatternDetailPage() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const { pattern, loading, error } = usePattern(id)
  const { images } = usePatternImages(id)
  // Titelbild groß: das Hauptbild kommt einzeln nach, bis dahin steht das Vorschaubild da.
  const cover = images.find((i) => i.id === pattern?.coverImageId) ?? images[0]
  const { data: coverData } = useImageData(id, cover)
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
        <ButtonLink to="/" variant="primary" className="mt-4">
          Zur Liste
        </ButtonLink>
      </section>
    )
  }

  /** In den Papierkorb verschieben; der Toast bietet „Rückgängig“ an. */
  async function remove() {
    if (!user || !pattern) return
    const { uid } = user
    const patternId = pattern.id
    try {
      await awaitIfOnline(trashPattern(uid, patternId))
      toast.show({
        message: 'In den Papierkorb verschoben.',
        duration: 8000,
        action: {
          label: 'Rückgängig',
          onClick: () =>
            void awaitIfOnline(restorePattern(uid, patternId)).catch((e: unknown) =>
              toast.error(e instanceof Error ? e.message : 'Wiederherstellen fehlgeschlagen.'),
            ),
        },
      })
      navigate('/', { replace: true })
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.')
    }
  }

  async function restore() {
    if (!user || !pattern) return
    try {
      await awaitIfOnline(restorePattern(user.uid, pattern.id))
      toast.success('Wiederhergestellt.')
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Wiederherstellen fehlgeschlagen.')
    }
  }

  /** „Nochmal häkeln“: neuer Durchgang (alles offen), dann direkt in den Häkelmodus. */
  async function crochetAgain() {
    if (!user || !pattern) return
    try {
      await awaitIfOnline(updateProgress(user.uid, pattern.id, startNewRun(pattern.progress)))
      navigate(`/pattern/${pattern.id}/crochet`)
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.')
    }
  }

  /** Setzt den Fortschritt sofort und bietet „Rückgängig“ an (alter Stand wird zurückgeschrieben). */
  async function selectRow(rowId: string) {
    if (!user || !pattern) return
    const { uid } = user
    const patternId = pattern.id
    const before = pattern.progress
    const label = counterSections(pattern, before)
      .flatMap((s) => s.rows)
      .find((r) => r.id === rowId)?.label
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

  /** Größe wählen: gilt für Anzeige und Häkelmodus (gespeichert im Fortschritt). */
  async function selectSize(size: string) {
    if (!user || !pattern || size === activeSize(pattern, pattern.progress)) return
    // Aufgelöste Gruppenreihen hängen von der Größe ab: Cursor und Haken danach bereinigen.
    const next = cleanProgress(pattern, { ...pattern.progress, size })
    try {
      await awaitIfOnline(updateProgress(user.uid, pattern.id, next))
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Speichern fehlgeschlagen.')
    }
  }

  if (pattern.deletedAt !== undefined) {
    return (
      <section className="space-y-3">
        <h1 className="break-words text-2xl font-bold">{pattern.title}</h1>
        <p
          role="status"
          className="rounded-lg bg-amber-100 p-3 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-100"
        >
          Diese Anleitung liegt im Papierkorb ({trashDaysLeft(pattern)} Tage bis zum endgültigen
          Löschen).
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="primary" onClick={() => void restore()}>
            <Undo2 size={18} aria-hidden="true" />
            Wiederherstellen
          </Button>
          <ButtonLink to="/trash">Zum Papierkorb</ButtonLink>
        </div>
      </section>
    )
  }

  const percent = Math.round(percentDone(pattern, pattern.progress))
  const finished = pattern.progress.status === 'fertig'
  const lastDone = lastCompletedText(pattern.progress)
  const hasRuns = finished || (pattern.progress.completedRuns ?? 0) > 0
  /** Ruhige Angabe statt Banner: „2× · zuletzt am 3.12.2026“. */
  const crocheted = hasRuns
    ? `${pattern.progress.completedRuns ?? 1}×${lastDone ? ` · zuletzt am ${lastDone}` : ''}`
    : undefined
  const keyMeta: { label: string; value: string | undefined; tone: TileTone; icon: ReactNode }[] = [
    {
      label: 'Nadelstärke',
      value: pattern.hookSize,
      tone: 'brand',
      icon: <Ruler size={20} aria-hidden="true" />,
    },
    {
      label: 'Garn',
      value: pattern.yarn,
      tone: 'accent',
      icon: <YarnBall size={20} />,
    },
    {
      label: 'Gehäkelt',
      value: crocheted,
      tone: 'sand',
      icon: <History size={20} aria-hidden="true" />,
    },
  ]
  const hasKey = keyMeta.some((k) => k.value)
  const moreMeta: [string, string | undefined][] = [
    ['Kategorie', pattern.category],
    ['Schwierigkeit', pattern.difficulty ? DIFFICULTY_LABEL[pattern.difficulty] : undefined],
    ['Maschenprobe', typeof pattern.gauge === 'string' ? pattern.gauge : undefined],
    [
      'Status',
      pattern.progress.status === 'in_arbeit'
        ? `${STATUS_LABEL.in_arbeit} (${percent} %)`
        : undefined,
    ],
  ]
  const hasMore = moreMeta.some(([, v]) => v) || pattern.materials.length > 0
  const current =
    pattern.progress.status === 'in_arbeit' ? locateCurrent(pattern, pattern.progress) : null
  // Alphabetisch (deutsch, ohne Groß/Klein-Unterschied), damit man beim Nachschlagen schnell findet.
  const abbreviations = Object.entries(pattern.abbreviations ?? {}).sort(([a], [b]) =>
    a.localeCompare(b, 'de', { sensitivity: 'base', numeric: true }),
  )

  const fileBase = safeFileName(pattern.title)
  const size = activeSize(pattern, pattern.progress)

  return (
    <article className="space-y-4 lg:grid lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)] lg:items-start lg:gap-8 lg:space-y-0">
      <div className="space-y-4 lg:sticky lg:top-4">
        <header>
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-1 text-sm text-brand-700 dark:text-brand-300"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Alle Anleitungen
          </Link>
          {cover && (
            <img
              src={coverData ?? cover.thumb}
              alt={cover.caption ?? 'Titelbild'}
              className="mt-1 aspect-video w-full rounded-3xl bg-stone-100 object-cover dark:bg-stone-800"
            />
          )}
          {/* Seltene Aktionen (Export, Papierkorb) als „…“ neben dem Titel, nicht in der Button-Zeile. */}
          <div className="mt-2 flex items-start gap-2">
            <h1 className="min-w-0 flex-1 break-words text-3xl">{pattern.title}</h1>
            <Menu
              label="Mehr Aktionen"
              items={[
                {
                  label: 'Als JSON exportieren',
                  icon: <Download size={18} aria-hidden="true" />,
                  onSelect: () =>
                    downloadTextFile(`${fileBase}.json`, exportJson(pattern), 'application/json'),
                },
                {
                  label: 'Als Markdown exportieren',
                  icon: <FileText size={18} aria-hidden="true" />,
                  onSelect: () =>
                    downloadTextFile(`${fileBase}.md`, exportMarkdown(pattern), 'text/markdown'),
                },
                {
                  label: 'In den Papierkorb',
                  icon: <Trash2 size={18} aria-hidden="true" />,
                  tone: 'danger',
                  onSelect: () => setConfirmDelete(true),
                },
              ]}
            />
          </div>
          {pattern.tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1" aria-label="Tags">
              {pattern.tags.map((t) => (
                <li key={t}>
                  <Chip tone="outline">{t}</Chip>
                </li>
              ))}
            </ul>
          )}
          {pattern.description && (
            <div className="mt-3 text-stone-700 dark:text-stone-300">
              <Markdown source={pattern.description} />
            </div>
          )}
        </header>

        {current && (
          <p className="rounded-3xl bg-brand-100 p-4 dark:bg-brand-950" aria-label="Aktuelle Reihe">
            <span className="text-lg font-extrabold text-brand-800 dark:text-brand-200">
              {current.row.label}
            </span>
            <span className="ml-2">{current.row.instruction}</span>
            <span className="mt-0.5 block text-sm text-stone-600 dark:text-stone-400">
              {current.section.title || 'Ohne Titel'} ·{' '}
              {current.rowNumber !== undefined
                ? `Reihe ${current.rowNumber} von ${current.rowTotal}`
                : 'Arbeitsschritt'}
              {current.row.stitchCount !== undefined && ` · ${current.row.stitchCount} M`}
              {size && ` · Größe ${size}`}
            </span>
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {countRows(pattern) > 0 && finished ? (
            <Button variant="primary" size="lg" onClick={() => void crochetAgain()}>
              <RotateCcw size={20} aria-hidden="true" />
              Nochmal häkeln
            </Button>
          ) : countRows(pattern) > 0 ? (
            <ButtonLink to={`/pattern/${pattern.id}/crochet`} variant="primary" size="lg">
              <Play size={20} aria-hidden="true" />
              {pattern.progress.status === 'in_arbeit' ? 'Weiter häkeln' : 'Häkelmodus starten'}
            </ButtonLink>
          ) : (
            <>
              <Button
                variant="primary"
                size="lg"
                disabled
                title="Die Anleitung hat noch keine Reihen"
              >
                <Play size={20} aria-hidden="true" />
                Häkelmodus starten
              </Button>
              <span className="basis-full text-sm text-stone-600 dark:text-stone-400">
                Füge zuerst Reihen hinzu, dann kannst du loslegen.
              </span>
            </>
          )}
          <ButtonLink to={`/pattern/${pattern.id}/edit`} size="lg">
            <Pencil size={18} aria-hidden="true" />
            Bearbeiten
          </ButtonLink>
        </div>

        <ConfirmDialog
          open={confirmDelete}
          title="In den Papierkorb verschieben?"
          confirmLabel="In den Papierkorb"
          onConfirm={() => {
            setConfirmDelete(false)
            void remove()
          }}
          onCancel={() => setConfirmDelete(false)}
        >
          „{pattern.title}“ liegt danach {TRASH_DAYS} Tage im Papierkorb und lässt sich dort
          wiederherstellen.
        </ConfirmDialog>

        {/* Eckdaten: Spalten nach verfügbarem Platz statt nach Breakpoint, damit lange
            Garnangaben in der schmalen Seitenspalte nicht zerquetscht werden. */}
        {(hasKey || hasMore) && (
          <Card as="div" className="text-sm">
            {hasKey && (
              <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-3">
                {keyMeta.map(
                  ({ label, value, tone, icon }) =>
                    value && (
                      <div key={label} className="flex min-w-0 items-center gap-3">
                        <IconTile tone={tone}>{icon}</IconTile>
                        <div className="min-w-0">
                          <dt className="text-xs font-semibold text-stone-600 dark:text-stone-400">
                            {label}
                          </dt>
                          <dd className="break-words font-bold">{value}</dd>
                        </div>
                      </div>
                    ),
                )}
              </dl>
            )}
            {hasMore && (
              <details
                className={
                  hasKey ? 'mt-3 border-t border-stone-100 pt-1 dark:border-stone-800' : ''
                }
              >
                <summary className="min-h-11 cursor-pointer py-2 font-bold">Mehr Angaben</summary>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                  {moreMeta.map(
                    ([label, value]) =>
                      value && (
                        <div key={label} className="contents">
                          <dt className="text-stone-600 dark:text-stone-400">{label}</dt>
                          <dd className="break-words">{value}</dd>
                        </div>
                      ),
                  )}
                  {pattern.materials.length > 0 && (
                    <div className="contents">
                      <dt className="text-stone-600 dark:text-stone-400">Material</dt>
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
              </details>
            )}
          </Card>
        )}
      </div>

      <div className="space-y-4">
        {pattern.sizes && pattern.sizes.length > 0 && (
          <SizePicker sizes={pattern.sizes} value={size} onChange={(s) => void selectSize(s)} />
        )}
        <PatternFacts pattern={pattern} size={size} />
        {pattern.sections.map((s) => (
          <SectionView
            key={s.id}
            section={s}
            sizes={pattern.sizes}
            progress={pattern.progress}
            onSelectRow={(rowId) => void selectRow(rowId)}
          />
        ))}

        <ImageGallery patternId={pattern.id} coverImageId={pattern.coverImageId} />

        {abbreviations.length > 0 && (
          <Card as="div">
            <details>
              <summary className="min-h-11 cursor-pointer font-bold">Abkürzungen</summary>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                {abbreviations.map(([short, long]) => (
                  <div key={short} className="contents">
                    <dt className="font-semibold">{short}</dt>
                    <dd>{long}</dd>
                  </div>
                ))}
              </dl>
            </details>
          </Card>
        )}
        {pattern.links && pattern.links.length > 0 && <PatternLinks links={pattern.links} />}
        {pattern.notes && (
          <Card as="section">
            <h2 className="text-xl">Notizen</h2>
            <div className="mt-2">
              <Markdown source={pattern.notes} />
            </div>
          </Card>
        )}
      </div>
    </article>
  )
}
