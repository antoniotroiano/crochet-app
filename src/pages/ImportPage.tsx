import { useRef, useState, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import AiPromptBox from '@/components/AiPromptBox'
import { btnGhost, btnPrimary, inputClass } from '@/components/editor/styles'
import PatternPreview from '@/components/PatternPreview'
import type { PatternDraft } from '@/domain/pattern'
import { createPattern } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { importFile } from '@/io/importFile'
import { fail, formatImportError, type ImportError, type Result } from '@/io/result'
import { newId } from '@/lib/ids'
import { awaitIfOnline } from '@/lib/online'

interface Entry {
  id: string
  source: string
  label?: string
  result: Result<PatternDraft, ImportError[]>
  savedId?: string
  saving?: boolean
  error?: string
}

const ACCEPT = '.json,.md,.markdown,.txt'

export default function ImportPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [entries, setEntries] = useState<Entry[]>([])
  const [text, setText] = useState('')
  const [dragging, setDragging] = useState(false)

  const patch = (id: string, changes: Partial<Entry>) =>
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...changes } : e)))

  function addSource(source: string, content: string) {
    const added = importFile(source, content).map((item): Entry => ({
      id: newId(),
      source,
      label: item.label,
      result: item.result,
    }))
    setEntries((list) => [...list, ...added])
  }

  async function readFiles(files: Iterable<File>) {
    for (const file of files) {
      try {
        addSource(file.name, await file.text())
      } catch {
        setEntries((list) => [
          ...list,
          {
            id: newId(),
            source: file.name,
            result: fail([{ path: '', message: 'Die Datei konnte nicht gelesen werden.' }]),
          },
        ])
      }
    }
  }

  function readText() {
    if (text.trim() === '') return
    addSource('Eingefügter Text', text)
    setText('')
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void readFiles(Array.from(e.dataTransfer.files))
  }

  // Synchrone Sperre: `entry.saving` stammt aus einer veralteten Closure und schützt nicht vor Doppelklicks.
  const inFlight = useRef(new Set<string>())
  const [savingAll, setSavingAll] = useState(false)

  async function save(entry: Entry) {
    if (!user || !entry.result.ok || entry.savedId || inFlight.current.has(entry.id)) return
    inFlight.current.add(entry.id)
    patch(entry.id, { saving: true, error: undefined })
    try {
      const { id, committed } = createPattern(user.uid, entry.result.value)
      await awaitIfOnline(committed)
      patch(entry.id, { saving: false, savedId: id })
    } catch (e) {
      patch(entry.id, {
        saving: false,
        error: e instanceof Error ? e.message : 'Speichern fehlgeschlagen.',
      })
      inFlight.current.delete(entry.id) // nur nach Fehler erneut erlaubt
    }
  }

  const pending = entries.filter((e) => e.result.ok && !e.savedId)

  async function saveAll() {
    if (savingAll) return
    setSavingAll(true)
    try {
      for (const entry of pending) await save(entry)
    } finally {
      setSavingAll(false)
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Importieren</h1>

      <div
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`space-y-2 rounded-xl border-2 border-dashed p-4 ${
          dragging
            ? 'border-rose-500 bg-rose-50 dark:bg-rose-950'
            : 'border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900'
        }`}
      >
        <h2 className="text-lg font-semibold">Datei wählen</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          JSON- oder Markdown-Dateien auswählen oder hierher ziehen. Mehrere Dateien sind möglich.
        </p>
        <input
          type="file"
          multiple
          accept={ACCEPT}
          aria-label="Dateien auswählen"
          onChange={(e) => {
            void readFiles(Array.from(e.target.files ?? []))
            e.target.value = '' // dieselbe Datei erneut wählbar
          }}
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-rose-600 file:px-4 file:text-white"
        />
      </div>

      <div className="space-y-2 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
        <h2 className="text-lg font-semibold">Text einfügen</h2>
        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Anleitung als JSON oder Markdown
          <textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Antwort aus dem KI-Chat hier einfügen …"
            className={`${inputClass} font-mono`}
          />
        </label>
        <button
          type="button"
          disabled={text.trim() === ''}
          onClick={readText}
          className={btnPrimary}
        >
          Einlesen
        </button>
      </div>

      {entries.length > 0 && (
        <section aria-label="Eingelesene Anleitungen" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Vorschau ({entries.length})</h2>
            <div className="flex gap-2">
              {pending.length > 1 && (
                <button
                  type="button"
                  disabled={savingAll}
                  onClick={() => void saveAll()}
                  className={`${btnPrimary} disabled:opacity-50`}
                >
                  Alle gültigen speichern ({pending.length})
                </button>
              )}
              <button type="button" onClick={() => setEntries([])} className={btnGhost}>
                Liste leeren
              </button>
            </div>
          </div>
          <ul className="space-y-3">
            {entries.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                open={entries.length === 1}
                onSave={() => void save(entry)}
                onEdit={() =>
                  entry.result.ok && navigate('/new', { state: { draft: entry.result.value } })
                }
                onRemove={() => setEntries((list) => list.filter((e) => e.id !== entry.id))}
              />
            ))}
          </ul>
        </section>
      )}

      <AiPromptBox />
    </section>
  )
}

interface CardProps {
  entry: Entry
  open: boolean
  onSave: () => void
  onEdit: () => void
  onRemove: () => void
}

function EntryCard({ entry, open, onSave, onEdit, onRemove }: CardProps) {
  const { result } = entry
  const name = result.ok ? result.value.title : (entry.label ?? entry.source)
  const where = entry.label ? `${entry.source} · ${entry.label}` : entry.source
  return (
    <li className="rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-medium">{name}</p>
          <p className="text-xs text-stone-500 dark:text-stone-400">{where}</p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
            entry.savedId
              ? 'bg-emerald-100 dark:bg-emerald-900 text-emerald-800 dark:text-emerald-200'
              : result.ok
                ? 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300'
                : 'bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200'
          }`}
        >
          {entry.savedId ? 'Gespeichert' : result.ok ? 'Bereit' : 'Fehler'}
        </span>
      </div>

      {!result.ok && (
        <ul
          role="alert"
          className="mt-2 list-disc space-y-1 pl-5 text-sm text-red-800 dark:text-red-200"
        >
          {result.error.map((e, i) => (
            <li key={i}>{formatImportError(e)}</li>
          ))}
        </ul>
      )}
      {entry.error && (
        <p
          role="alert"
          className="mt-2 rounded-lg bg-red-50 dark:bg-red-950 p-2 text-sm text-red-800 dark:text-red-200"
        >
          {entry.error}
        </p>
      )}

      {result.ok && (
        <details open={open} className="mt-2">
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-rose-700 dark:text-rose-300">
            Vorschau
          </summary>
          <PatternPreview draft={result.value} />
        </details>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {entry.savedId ? (
          <Link to={`/pattern/${entry.savedId}`} className={btnGhost}>
            Öffnen
          </Link>
        ) : (
          result.ok && (
            <>
              <button type="button" disabled={entry.saving} onClick={onSave} className={btnPrimary}>
                {entry.saving ? 'Speichere …' : 'Speichern'}
              </button>
              <button type="button" onClick={onEdit} className={btnGhost}>
                Im Editor öffnen
              </button>
            </>
          )
        )}
        <button type="button" onClick={onRemove} className={btnGhost}>
          Entfernen
        </button>
      </div>
    </li>
  )
}
