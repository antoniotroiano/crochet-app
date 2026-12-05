import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  Keyboard,
  Minus,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Undo2,
} from 'lucide-react'
import InstructionText from '@/components/crochet/InstructionText'
import RowNote from '@/components/crochet/RowNote'
import InfoDialog from '@/components/ui/InfoDialog'
import { Button, ButtonLink, IconButton } from '@/components/ui/Button'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import ErrorNotice from '@/components/ui/ErrorNotice'
import Loading from '@/components/ui/Loading'
import type { Pattern, Progress } from '@/domain/pattern'
import {
  adjustFreeCounter,
  counterState,
  justReachedTarget,
  locateCurrent,
  nextRow,
  percentDone,
  prevRow,
  setRowNote,
  startNewRun,
} from '@/domain/progress'
import { activeSize } from '@/domain/structure'
import { useCrochetShortcuts } from '@/hooks/useCrochetShortcuts'
import { useOnline } from '@/hooks/useOnline'
import { usePattern } from '@/hooks/usePattern'
import { useProgressSync } from '@/hooks/useProgressSync'
import { useStoredState } from '@/hooks/useStoredState'
import { useWakeLock } from '@/hooks/useWakeLock'

const MAX_UNDO = 50
/** Orientierungs-Pillen unter dem Reihenlabel (Durchgang, Wiederholung, Maschen). */
const CHIP =
  'rounded-full bg-brand-50 px-2.5 py-0.5 text-brand-800 lg:px-4 lg:py-1 dark:bg-brand-950 dark:text-brand-200'
/**
 * Schriftgrößen der Anweisung (Stufe 1 = Standard; groß genug, um sie mit Abstand zu lesen).
 * Am Desktop deutlich größer, weil die Reihenkarte dort viel Platz hat.
 */
const FONT_STEPS = [
  'text-2xl lg:text-4xl',
  'text-3xl lg:text-5xl',
  'text-4xl lg:text-6xl',
  'text-5xl lg:text-7xl',
]
/** Große Zählschritte; nur bei Reihen ohne Ziel oder ab dieser Maschenzahl. */
const BIG_STEPS = [-10, 10, 20]
const BIG_STEPS_FROM = 20
const SHORTCUTS: [string, string][] = [
  ['Leertaste / Enter', 'Fertig / Weiter'],
  ['Rücktaste', 'Reihe zurück'],
  ['+ / -', 'Zähler hoch / runter'],
  ['Strg + Z', 'Rückgängig'],
  ['?', 'Diese Hilfe'],
]

export default function CrochetModePage() {
  const { id } = useParams()
  const { pattern, loading, error } = usePattern(id)

  if (loading)
    return (
      <Screen>
        <Loading />
        <ButtonLink to={id ? `/pattern/${id}` : '/'} className="mt-4">
          Zurück
        </ButtonLink>
      </Screen>
    )
  if (error) {
    return (
      <Screen>
        <ErrorNotice>Die Anleitung konnte nicht geladen werden. ({error})</ErrorNotice>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="primary" size="lg" onClick={() => window.location.reload()}>
            Erneut versuchen
          </Button>
          <ButtonLink to="/" size="lg">
            Zur Liste
          </ButtonLink>
        </div>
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
        <ButtonLink to="/" variant="primary" size="lg" className="mt-4">
          Zur Liste
        </ButtonLink>
      </Screen>
    )
  }
  return <Counter pattern={pattern} />
}

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto min-h-dvh max-w-xl bg-paper dark:bg-stone-950 p-4 text-stone-900 dark:text-stone-100">
      {children}
    </main>
  )
}

function Counter({ pattern }: { pattern: Pattern }) {
  useWakeLock()
  // Kein Pull-to-Refresh / Gummiband-Scrollen, solange man zählt.
  useEffect(() => {
    const root = document.documentElement
    root.classList.add('overscroll-y-contain')
    return () => root.classList.remove('overscroll-y-contain')
  }, [])
  const online = useOnline()
  const { progress, setProgress, saving, error, retry } = useProgressSync(pattern)
  const [history, setHistory] = useState<Progress[]>([])
  const [confirmReset, setConfirmReset] = useState(false)
  const [helpOpen, setHelpOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  /** Zählerstand vor „Zähler zurücksetzen“: erlaubt, ihn mit einem Tipp zurückzuholen. */
  const [clearedCounter, setClearedCounter] = useState<number | null>(null)
  /** Zählt hoch, wenn „Weiter“ gedrückt wurde: lässt das Häkchen kurz aufblitzen. */
  const [flash, setFlash] = useState(0)
  const [autoReset, setAutoReset] = useStoredState(
    'maschenwerk.crochet.autoResetCounter',
    true,
    (raw) => (raw === 'true' ? true : raw === 'false' ? false : undefined),
  )
  const [fontStep, setFontStep] = useStoredState('maschenwerk.crochet.fontStep', 1, (raw) => {
    const n = Number(raw)
    return Number.isInteger(n) && n >= 0 && n < FONT_STEPS.length ? n : undefined
  })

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
    setClearedCounter(null)
    // Mit automatischem Zurücksetzen gehört der Zählerstand zum Schritt (sonst ginge das Gezählte
    // verloren); ohne gilt der Zähler als frei und behält seinen aktuellen Stand.
    setProgress({ ...last, freeCounter: autoReset ? last.freeCounter : progress.freeCounter })
  }
  const stepOptions = { resetCounter: autoReset }
  function goNext() {
    if (progress.status === 'fertig') return
    const next = nextRow(pattern, progress, stepOptions)
    if (next === progress) return
    act(next)
    setClearedCounter(null)
    setFlash((n) => n + 1)
  }
  function goPrev() {
    act(prevRow(pattern, progress, stepOptions))
    setClearedCounter(null)
  }
  /** Zähler ändern; am Ziel kurz vibrieren (wo das Gerät es kann). */
  function bump(delta: number) {
    const next = adjustFreeCounter(progress, delta)
    if (next.freeCounter === progress.freeCounter) return
    setClearedCounter(null)
    if (justReachedTarget(progress.freeCounter, next.freeCounter, position?.row.stitchCount)) {
      navigator.vibrate?.(30)
    }
    setProgress(next)
  }
  function clearCounter() {
    if (progress.freeCounter === 0) return
    setClearedCounter(progress.freeCounter)
    setProgress({ ...progress, freeCounter: 0 })
  }
  function restoreCounter() {
    if (clearedCounter === null) return
    setProgress({ ...progress, freeCounter: clearedCounter })
    setClearedCounter(null)
  }
  function openHelp() {
    setSettingsOpen(false)
    setHelpOpen(true)
  }
  function askReset() {
    setSettingsOpen(false)
    setConfirmReset(true)
  }
  const dialogOpen = confirmReset || helpOpen || settingsOpen
  useCrochetShortcuts({
    next: () => !dialogOpen && goNext(),
    prev: () => !dialogOpen && goPrev(),
    counterUp: () => !dialogOpen && bump(1),
    counterDown: () => !dialogOpen && bump(-1),
    undo: () => !dialogOpen && undo(),
    toggleHelp: () => (helpOpen ? setHelpOpen(false) : openHelp()),
  })
  function reset() {
    act(startNewRun(progress)) // Notizen und bisherige Durchgänge bleiben
    setConfirmReset(false)
  }

  if (!position) {
    return (
      <Screen>
        <Link
          to={`/pattern/${pattern.id}`}
          className="inline-flex min-h-11 items-center gap-1 text-sm text-brand-700 dark:text-brand-300"
        >
          <ArrowLeft size={18} aria-hidden="true" />
          Zurück zur Anleitung
        </Link>
        <h1 className="mt-4 text-2xl font-bold">{pattern.title}</h1>
        <p className="mt-2 text-stone-600 dark:text-stone-400">
          Diese Anleitung hat noch keine Reihen.
        </p>
        <ButtonLink to={`/pattern/${pattern.id}/edit`} variant="primary" size="lg" className="mt-4">
          Im Editor bearbeiten
        </ButtonLink>
      </Screen>
    )
  }

  const { section, row, repeat, repeatDone, next, index, total, pass, passes } = position
  const { rowNumber, rowTotal } = position
  const size = activeSize(pattern, progress)
  const repeatShown = Math.min(repeatDone + 1, repeat)
  const target = row.stitchCount
  const counter = counterState(progress.freeCounter, target)
  const bigSteps = !target || target >= BIG_STEPS_FROM

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-paper text-stone-900 short:grid short:max-w-4xl short:grid-cols-[minmax(0,1fr)_18rem] short:grid-rows-[auto_1fr] lg:grid lg:max-w-5xl lg:grid-cols-[minmax(0,1fr)_24rem] lg:grid-rows-[auto_1fr] dark:bg-stone-950 dark:text-stone-100">
      <header className="sticky top-0 z-20 bg-paper px-2 py-1 shadow-soft pt-[calc(0.25rem+env(safe-area-inset-top))] standalone:pt-[calc(1rem+env(safe-area-inset-top))] short:col-span-2 lg:col-span-2 dark:border-b dark:border-stone-700 dark:bg-stone-900 dark:shadow-none">
        <h1 className="sr-only">{pattern.title}</h1>
        <div className="flex items-center gap-1">
          <Link
            to={`/pattern/${pattern.id}`}
            aria-label="Beenden"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl text-brand-700 dark:text-brand-300"
          >
            <ArrowLeft size={22} aria-hidden="true" />
          </Link>
          <div className="min-w-0 flex-1 px-1">
            <div className="flex items-baseline justify-between gap-2 text-sm font-medium text-stone-700 dark:text-stone-300">
              <span>
                Schritt {index + 1} von {total}
              </span>
              {/* Immer im Layout, damit nichts springt, wenn gespeichert wird. */}
              <span className={saving ? 'font-normal' : 'invisible'} aria-hidden={!saving}>
                Speichere …
              </span>
              <span>{percent} %</span>
            </div>
            <div
              role="progressbar"
              aria-label="Fortschritt"
              aria-valuenow={percent}
              aria-valuemin={0}
              aria-valuemax={100}
              className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-700"
            >
              <div
                className="h-full bg-brand-500 transition-[width] duration-300"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>
          <IconButton
            variant="ghost"
            aria-label="Anzeige und Einstellungen"
            onClick={() => setSettingsOpen(true)}
          >
            <SlidersHorizontal size={22} aria-hidden="true" />
          </IconButton>
        </div>
      </header>

      <ConfirmDialog
        open={confirmReset}
        title="Fortschritt zurücksetzen?"
        confirmLabel="Ja, zurücksetzen"
        onConfirm={reset}
        onCancel={() => setConfirmReset(false)}
      >
        Alle Reihen und der Zähler beginnen von vorn, deine Reihennotizen bleiben. Mit „Aktion
        rückgängig“ lässt sich das zurücknehmen.
      </ConfirmDialog>

      <InfoDialog open={settingsOpen} title="Anzeige" onClose={() => setSettingsOpen(false)}>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm text-stone-700 dark:text-stone-300">Schriftgröße</span>
            <div className="flex gap-2">
              <Button
                aria-label="Schrift kleiner"
                className="size-11 px-0"
                disabled={fontStep === 0}
                onClick={() => setFontStep(fontStep - 1)}
              >
                <span aria-hidden="true" className="text-sm">
                  A
                </span>
              </Button>
              <Button
                aria-label="Schrift größer"
                className="size-11 px-0"
                disabled={fontStep === FONT_STEPS.length - 1}
                onClick={() => setFontStep(fontStep + 1)}
              >
                <span aria-hidden="true" className="text-xl">
                  A
                </span>
              </Button>
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-3 text-sm text-stone-700 dark:text-stone-300">
            <input
              type="checkbox"
              checked={autoReset}
              onChange={(e) => setAutoReset(e.target.checked)}
              className="size-5 accent-brand-600"
            />
            Zähler bei „Fertig / Weiter“ auf 0 setzen
          </label>
          <Button variant="ghost" className="hidden md:inline-flex" onClick={openHelp}>
            <Keyboard size={18} aria-hidden="true" />
            Tastenkürzel (?)
          </Button>
          <div className="border-t border-stone-200 pt-3 dark:border-stone-700">
            <Button variant="ghost" block onClick={askReset}>
              Fortschritt zurücksetzen
            </Button>
          </div>
        </div>
      </InfoDialog>

      <InfoDialog open={helpOpen} title="Tastenkürzel" onClose={() => setHelpOpen(false)}>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-2">
          {SHORTCUTS.map(([keys, action]) => (
            <div key={keys} className="contents">
              <dt>
                <kbd className="rounded border border-stone-300 bg-stone-100 px-1.5 py-0.5 font-mono text-xs dark:border-stone-600 dark:bg-stone-800">
                  {keys}
                </kbd>
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
      </InfoDialog>

      <main className="flex flex-1 flex-col gap-4 p-4 short:col-start-1 lg:col-start-1 lg:p-6">
        {!online && (
          <p
            role="status"
            className="rounded-xl bg-amber-100 px-3 py-2 text-sm text-amber-900 dark:bg-amber-900 dark:text-amber-100"
          >
            Offline – dein Stand wird synchronisiert, sobald wieder Netz da ist.
          </p>
        )}
        {error && (
          <p
            role="alert"
            className="flex flex-wrap items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
          >
            Speichern fehlgeschlagen. Dein Stand ist hier noch da.
            <Button className="min-h-11 px-3" onClick={retry}>
              Erneut versuchen
            </Button>
          </p>
        )}
        {finished && (
          <p
            role="status"
            className="rounded-3xl bg-accent-50 p-4 text-center text-accent-900 dark:bg-accent-950 dark:text-accent-100"
          >
            <span className="font-display text-3xl font-bold text-accent-800 dark:text-accent-200">
              Geschafft!
            </span>
            <span className="mt-1 block text-lg">
              Die Anleitung ist fertig – {total} {total === 1 ? 'Reihe' : 'Reihen'} gehäkelt.
            </span>
          </p>
        )}

        {/* Die Reihenkarte füllt den freien Platz, die Anweisung steht mittig darin. */}
        <div className="relative flex flex-1 flex-col">
          {flash > 0 && (
            <span
              key={flash}
              aria-hidden="true"
              className="animate-check pointer-events-none absolute right-3 top-3 z-10 rounded-full bg-emerald-500 p-1.5 text-white motion-reduce:hidden"
            >
              <Check size={20} />
            </span>
          )}
          <section
            key={`${row.id}:${repeatDone}`}
            aria-label="Aktuelle Reihe"
            className="animate-row-in flex flex-1 flex-col justify-center rounded-3xl bg-white p-4 text-center shadow-lift lg:p-6 dark:bg-stone-900 dark:shadow-none dark:ring-1 dark:ring-stone-700"
          >
            {section.title && (
              <p className="text-sm text-stone-600 dark:text-stone-400">{section.title}</p>
            )}
            <p className="font-display mt-1 text-balance break-words text-xl lg:text-2xl font-bold text-brand-700 dark:text-brand-300">
              {row.label || (row.type === 'step' ? 'Arbeitsschritt' : '')}
            </p>
            {row.group && (
              <p className="mt-1 text-sm text-stone-600 dark:text-stone-400">
                Gruppe {row.group.label} · Durchgang {row.group.pass} von {row.group.passes}
                {row.group.instruction && ` · ${row.group.instruction}`}
              </p>
            )}
            {(row.stitchCount !== undefined ||
              passes > 1 ||
              repeat > 1 ||
              row.type !== 'row' ||
              (rowNumber !== undefined && rowTotal > 1) ||
              size) && (
              <div className="mt-2 flex flex-wrap justify-center gap-1.5 text-sm font-medium lg:gap-2 lg:text-base">
                {row.type === 'step' && <p className={CHIP}>Arbeitsschritt</p>}
                {row.type === 'round' && <p className={CHIP}>Runde</p>}
                {rowNumber !== undefined && rowTotal > 1 && (
                  <p className={CHIP}>
                    {row.type === 'round' ? 'Runde' : 'Reihe'} {rowNumber} von {rowTotal}
                  </p>
                )}
                {size && <p className={CHIP}>Größe {size}</p>}
                {passes > 1 && (
                  <p className={CHIP}>
                    Durchgang {pass} von {passes}
                  </p>
                )}
                {repeat > 1 && (
                  <p className={CHIP}>
                    Wdh. {repeatShown} von {repeat}
                  </p>
                )}
                {row.stitchCount !== undefined && (
                  <p className={CHIP}>= {row.stitchCount} Maschen</p>
                )}
              </div>
            )}
            <InstructionText
              text={row.instruction}
              abbreviations={pattern.abbreviations}
              className={FONT_STEPS[fontStep]}
            />
            <RowNote
              note={progress.rowNotes?.[row.id]}
              onSave={(text) => setProgress(setRowNote(pattern, progress, row.id, text))}
            />
          </section>
        </div>

        {next && !finished && (
          <p className="line-clamp-2 text-center text-sm text-stone-600 dark:text-stone-400">
            Danach:{' '}
            <span className="font-medium text-stone-700 dark:text-stone-300">{next.row.label}</span>{' '}
            – {next.row.instruction}
            {next.section.id !== section.id && ` (${next.section.title || 'nächster Abschnitt'})`}
          </p>
        )}
      </main>

      <footer className="sticky bottom-0 space-y-2 bg-white p-3 shadow-[0_-4px_18px_-8px_rgb(60_45_25/0.18)] pb-[calc(0.75rem+env(safe-area-inset-bottom))] short:sticky short:top-16 short:col-start-2 short:row-start-2 short:self-start short:shadow-none short:border-l short:border-stone-200 lg:sticky lg:top-20 lg:col-start-2 lg:row-start-2 lg:m-6 lg:ml-0 lg:self-start lg:rounded-3xl lg:p-4 lg:shadow-lift dark:border-t lg:dark:border lg:dark:border-stone-700 dark:border-stone-700 dark:bg-stone-900 dark:shadow-none">
        <section
          aria-label="Zähler"
          className={`rounded-3xl border p-2 transition-colors duration-150 ${
            counter === 'reached'
              ? 'border-emerald-500 bg-emerald-50 dark:border-emerald-400 dark:bg-emerald-950'
              : counter === 'over'
                ? 'border-red-400 bg-red-50 dark:border-red-500 dark:bg-red-950'
                : 'border-stone-200 dark:border-stone-700'
          }`}
        >
          <span className="sr-only">
            {target ? `Maschen zählen (Ziel ${target})` : 'Maschen zählen'}
          </span>
          <div className="flex items-center gap-2">
            <IconButton
              variant="ghost"
              aria-label="Zähler zurücksetzen"
              disabled={progress.freeCounter === 0}
              onClick={clearCounter}
            >
              <RotateCcw size={20} aria-hidden="true" />
            </IconButton>
            <Button
              aria-label="Zähler minus eins"
              size="lg"
              className="size-14 shrink-0 rounded-2xl px-0"
              disabled={progress.freeCounter === 0}
              onClick={() => bump(-1)}
            >
              <Minus size={26} aria-hidden="true" />
            </Button>
            <output
              aria-label="Zählerstand"
              className={`font-display min-w-0 flex-1 text-center text-4xl font-bold tabular-nums transition-colors duration-150 ${
                counter === 'reached'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : counter === 'over'
                    ? 'text-red-700 dark:text-red-400'
                    : ''
              }`}
            >
              {progress.freeCounter}
              {target ? (
                <span className="text-xl font-semibold text-stone-600 dark:text-stone-400">
                  {' '}
                  / {target}
                </span>
              ) : null}
            </output>
            <Button
              aria-label="Zähler plus eins"
              variant={counter === 'reached' ? 'secondary' : 'primary'}
              size="lg"
              className="size-14 shrink-0 rounded-2xl px-0"
              onClick={() => bump(1)}
            >
              <Plus size={26} aria-hidden="true" />
            </Button>
          </div>
          {bigSteps && (
            <div className="mt-2 flex gap-2">
              {BIG_STEPS.map((step) => (
                <Button
                  key={step}
                  aria-label={`Zähler ${step < 0 ? 'minus' : 'plus'} ${Math.abs(step)}`}
                  className="min-h-12 flex-1 px-0 text-base tabular-nums"
                  disabled={step < 0 && progress.freeCounter === 0}
                  onClick={() => bump(step)}
                >
                  {step < 0 ? `−${-step}` : `+${step}`}
                </Button>
              ))}
            </div>
          )}
          {/* Feste Höhe: der Hauptbutton darf nicht springen, wenn eine Meldung erscheint. */}
          <p
            role="status"
            className={`mt-1 flex min-h-6 items-center justify-center gap-1 text-center text-sm font-medium ${
              counter === 'reached'
                ? 'text-emerald-800 dark:text-emerald-300'
                : counter === 'over'
                  ? 'text-red-800 dark:text-red-300'
                  : 'text-stone-700 dark:text-stone-300'
            }`}
          >
            {counter === 'reached' && `Ziel erreicht: ${target} Maschen.`}
            {counter === 'over' &&
              target !== undefined &&
              `${progress.freeCounter - target} Maschen zu viel (Ziel: ${target}). Nachzählen?`}
            {counter !== 'reached' &&
              counter !== 'over' &&
              !(clearedCounter !== null && progress.freeCounter === 0) &&
              'Maschen'}
            {counter !== 'reached' &&
              counter !== 'over' &&
              clearedCounter !== null &&
              progress.freeCounter === 0 && (
                <>
                  Zähler war bei {clearedCounter}.
                  <button
                    type="button"
                    onClick={restoreCounter}
                    className="relative px-1 font-medium text-brand-700 underline after:absolute after:-inset-x-1 after:-inset-y-2 dark:text-brand-300"
                  >
                    Zurückholen
                  </button>
                </>
              )}
          </p>
        </section>
        {finished ? (
          <ButtonLink
            to={`/pattern/${pattern.id}`}
            variant="primary"
            size="xl"
            block
            className="short:min-h-14 short:text-xl"
          >
            Zur Anleitung
          </ButtonLink>
        ) : (
          <Button
            variant="primary"
            size="xl"
            block
            onClick={goNext}
            className={`short:min-h-14 short:text-xl ${
              counter === 'reached' ? 'ring-4 ring-brand-200 dark:ring-brand-800' : ''
            }`}
          >
            Fertig / Weiter
          </Button>
        )}
        <div className="flex gap-2">
          <Button
            className="flex-1"
            disabled={prevRow(pattern, progress) === progress}
            onClick={goPrev}
          >
            <ChevronLeft size={20} aria-hidden="true" />
            Reihe zurück
          </Button>
          <Button className="flex-1" disabled={history.length === 0} onClick={undo}>
            <Undo2 size={20} aria-hidden="true" />
            Rückgängig
          </Button>
        </div>
      </footer>
    </div>
  )
}
