import { useMemo, useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import BackupRestore from '@/components/BackupRestore'
import AiPromptBox from '@/components/AiPromptBox'
import { Check, FilePlus, Pencil, Save, Trash2 } from 'lucide-react'
import { Button, ButtonLink } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import { Textarea } from '@/components/ui/Input'
import PatternPreview from '@/components/PatternPreview'
import type { PatternDraft } from '@/domain/pattern'
import { createPattern } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePatterns } from '@/hooks/usePatterns'
import { parseBackup, type ParsedBackup } from '@/io/backup'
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
  const [backup, setBackup] = useState<{
    source: string
    parsed: Result<ParsedBackup, ImportError[]>
  } | null>(null)
  const { patterns, trashed, expired } = usePatterns()
  const existingIds = useMemo(
    () => new Set([...patterns, ...trashed, ...expired].map((p) => p.id)),
    [patterns, trashed, expired],
  )

  const patch = (id: string, changes: Partial<Entry>) =>
    setEntries((list) => list.map((e) => (e.id === id ? { ...e, ...changes } : e)))

  function addSource(source: string, content: string) {
    const parsedBackup = parseBackup(content)
    if (parsedBackup) {
      setBackup({ source, parsed: parsedBackup }) // Backups haben ihre eigene Vorschau
      return
    }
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

      <Card
        onDragOver={(e) => {
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={`space-y-2 border-2 border-dashed transition-colors duration-150 ${
          dragging
            ? 'border-brand-500 bg-brand-50 dark:bg-brand-950'
            : 'border-stone-300 dark:border-stone-600'
        }`}
      >
        <h2 className="text-lg font-semibold">Datei wählen</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          JSON- oder Markdown-Dateien auswählen oder hierher ziehen. Mehrere Dateien sind möglich.
          Auch ein Backup aus den Einstellungen lässt sich so wiederherstellen.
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
          className="block w-full text-sm file:mr-3 file:min-h-11 file:rounded-lg file:border-0 file:bg-brand-600 file:px-4 file:text-white"
        />
      </Card>

      <Card className="space-y-2">
        <h2 className="text-lg font-semibold">Text einfügen</h2>
        <label className="block text-sm font-medium text-stone-700 dark:text-stone-300">
          Anleitung als JSON oder Markdown
          <Textarea
            rows={6}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Antwort aus dem KI-Chat hier einfügen …"
            className="mt-1 font-mono"
          />
        </label>
        <Button variant="primary" disabled={text.trim() === ''} onClick={readText}>
          <FilePlus size={18} aria-hidden="true" />
          Einlesen
        </Button>
      </Card>

      {backup && (
        <BackupRestore
          source={backup.source}
          parsed={backup.parsed}
          existingIds={existingIds}
          onClose={() => setBackup(null)}
        />
      )}

      {entries.length > 0 && (
        <section aria-label="Eingelesene Anleitungen" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-semibold">Vorschau ({entries.length})</h2>
            <div className="flex gap-2">
              {pending.length > 1 && (
                <Button variant="primary" disabled={savingAll} onClick={() => void saveAll()}>
                  <Save size={18} aria-hidden="true" />
                  Alle gültigen speichern ({pending.length})
                </Button>
              )}
              <Button onClick={() => setEntries([])}>Liste leeren</Button>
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
    <Card as="li">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="break-words font-medium">{name}</p>
          <p className="text-xs text-stone-600 dark:text-stone-400">{where}</p>
        </div>
        <Chip className="shrink-0" tone={entry.savedId ? 'emerald' : result.ok ? 'neutral' : 'red'}>
          {entry.savedId ? 'Gespeichert' : result.ok ? 'Bereit' : 'Fehler'}
        </Chip>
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
          <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium text-brand-700 dark:text-brand-300">
            Vorschau
          </summary>
          <PatternPreview draft={result.value} />
        </details>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {entry.savedId ? (
          <ButtonLink to={`/pattern/${entry.savedId}`}>
            <Check size={18} aria-hidden="true" />
            Öffnen
          </ButtonLink>
        ) : (
          result.ok && (
            <>
              <Button variant="primary" disabled={entry.saving} onClick={onSave}>
                {entry.saving ? 'Speichere …' : 'Speichern'}
              </Button>
              <Button onClick={onEdit}>
                <Pencil size={18} aria-hidden="true" />
                Im Editor öffnen
              </Button>
            </>
          )
        )}
        <Button onClick={onRemove}>
          <Trash2 size={18} aria-hidden="true" />
          Entfernen
        </Button>
      </div>
    </Card>
  )
}
