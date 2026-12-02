import { useRef, useState } from 'react'
import { ArchiveRestore, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import { Chip } from '@/components/ui/Chip'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { useToast } from '@/components/ui/toast-context'
import { restoreBackup, type DuplicateMode } from '@/firebase/backupRepo'
import { useAuth } from '@/hooks/useAuth'
import type { ParsedBackup } from '@/io/backup'
import { formatImportError, type ImportError, type Result } from '@/io/result'
import { awaitIfOnline } from '@/lib/online'

interface Props {
  source: string
  parsed: Result<ParsedBackup, ImportError[]>
  /** IDs der vorhandenen Anleitungen (auch im Papierkorb): gleiche ID = Dublette. */
  existingIds: ReadonlySet<string>
  onClose: () => void
}

/** Vorschau und Wiederherstellen einer Backup-Datei (`crochet-backup`). */
export default function BackupRestore({ source, parsed, existingIds, onClose }: Props) {
  const { user } = useAuth()
  const toast = useToast()
  const [mode, setMode] = useState<DuplicateMode>('skip')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = useRef(false)

  if (!parsed.ok) {
    return (
      <Card as="section" aria-label="Backup" className="space-y-2">
        <h2 className="text-lg font-semibold">Backup {source}</h2>
        <ul
          role="alert"
          className="list-disc space-y-1 pl-5 text-sm text-red-800 dark:text-red-200"
        >
          {parsed.error.map((e, i) => (
            <li key={i}>{formatImportError(e)}</li>
          ))}
        </ul>
        <Button onClick={onClose}>Schließen</Button>
      </Card>
    )
  }

  const { items, exportedAt } = parsed.value
  const valid = items.flatMap((i) => (i.result.ok ? [i.result.value] : []))
  const duplicates = valid.filter((p) => existingIds.has(p.id)).length
  const toRestore = mode === 'skip' ? valid.length - duplicates : valid.length
  const photos = valid.reduce((n, p) => n + p.images.length, 0)

  function restore() {
    if (!user || started.current) return // Sperre gegen Doppelklick
    started.current = true
    setBusy(true)
    setError(null)
    try {
      const { committed, restored, skipped } = restoreBackup(user.uid, valid, existingIds, mode)
      awaitIfOnline(committed)
        .then(() => {
          toast.success(
            `${restored} Anleitung(en) wiederhergestellt${skipped > 0 ? `, ${skipped} übersprungen` : ''}.`,
          )
          onClose()
        })
        .catch((e: unknown) => fail(e))
    } catch (e) {
      fail(e)
    }
  }
  function fail(e: unknown) {
    started.current = false
    setBusy(false)
    setError(e instanceof Error ? e.message : 'Das Backup konnte nicht wiederhergestellt werden.')
  }

  return (
    <Card as="section" aria-label="Backup" className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Backup wiederherstellen</h2>
          <p className="text-sm text-stone-600 dark:text-stone-400">
            {source}
            {exportedAt && ` · erstellt am ${new Date(exportedAt).toLocaleDateString('de-DE')}`}
            {` · ${valid.length} Anleitung(en), ${photos} Foto(s)`}
          </p>
        </div>
        <Button
          variant="ghost"
          aria-label="Backup verwerfen"
          className="size-11 px-0"
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </Button>
      </div>

      <ul className="divide-y divide-stone-100 dark:divide-stone-800">
        {items.map((item, i) => (
          <li key={i} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span className="min-w-0 break-words font-medium">{item.label}</span>
            {item.result.ok ? (
              <span className="flex gap-1">
                <Chip tone="neutral">{item.result.value.images.length} Foto(s)</Chip>
                {existingIds.has(item.result.value.id) ? (
                  <Chip tone="amber">Schon vorhanden</Chip>
                ) : (
                  <Chip tone="emerald">Neu</Chip>
                )}
              </span>
            ) : (
              <Chip tone="red">Fehler</Chip>
            )}
            {!item.result.ok && (
              <ul role="alert" className="basis-full list-disc pl-5 text-red-800 dark:text-red-200">
                {item.result.error.map((e, j) => (
                  <li key={j}>{formatImportError(e)}</li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      {duplicates > 0 && (
        <fieldset className="space-y-1">
          <legend className="text-sm font-medium text-stone-700 dark:text-stone-300">
            {duplicates} Anleitung(en) gibt es schon
          </legend>
          {(
            [
              ['skip', 'Überspringen'],
              ['copy', 'Als Kopie anlegen'],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="radio"
                name="duplicate-mode"
                checked={mode === value}
                onChange={() => setMode(value)}
                className="size-5 accent-brand-600"
              />
              {label}
            </label>
          ))}
        </fieldset>
      )}

      {error && <ErrorNotice>{error}</ErrorNotice>}
      <Button variant="primary" disabled={busy || toRestore === 0} onClick={restore}>
        <ArchiveRestore size={18} aria-hidden="true" />
        {busy ? 'Stelle wieder her …' : `${toRestore} Anleitung(en) wiederherstellen`}
      </Button>
    </Card>
  )
}
