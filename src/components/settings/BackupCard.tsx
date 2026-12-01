import { useState } from 'react'
import { Archive, Download, Trash2 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Button, ButtonLink } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { useToast } from '@/components/ui/toast-context'
import type { PatternImage } from '@/domain/image'
import { fetchImages } from '@/firebase/imagesRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePatterns } from '@/hooks/usePatterns'
import { exportBackup } from '@/io/backup'
import { exportCollection } from '@/io/exportCollection'
import { downloadTextFile } from '@/lib/download'

/** Daten: vollständiges Backup, Austauschformat und Papierkorb. */
export default function BackupCard() {
  const { user } = useAuth()
  const { patterns, trashed, loading, error } = usePatterns()
  const toast = useToast()
  const [status, setStatus] = useState<string | null>(null)
  const [backupError, setBackupError] = useState<string | null>(null)
  const date = () => new Date().toISOString().slice(0, 10)
  const empty = loading || patterns.length === 0

  function exportAll() {
    downloadTextFile(
      `maschenwerk-anleitungen-${date()}.json`,
      exportCollection(patterns),
      'application/json',
    )
    toast.success(`${patterns.length} Anleitung(en) exportiert.`)
  }

  async function backup() {
    if (!user) return
    setBackupError(null)
    try {
      const imagesByPattern: Record<string, PatternImage[]> = {}
      for (const [i, p] of patterns.entries()) {
        setStatus(`Fotos werden gesammelt … (${i + 1} von ${patterns.length})`)
        imagesByPattern[p.id] = await fetchImages(user.uid, p.id)
      }
      downloadTextFile(
        `maschenwerk-backup-${date()}.json`,
        exportBackup(patterns, imagesByPattern),
        'application/json',
      )
      const photos = Object.values(imagesByPattern).reduce((n, list) => n + list.length, 0)
      toast.success(`Backup gespeichert: ${patterns.length} Anleitung(en), ${photos} Foto(s).`)
    } catch (e) {
      setBackupError(e instanceof Error ? e.message : 'Das Backup konnte nicht erstellt werden.')
    } finally {
      setStatus(null)
    }
  }

  return (
    <Card as="section" aria-labelledby="data-title" className="space-y-3">
      <h2 id="data-title" className="text-lg font-semibold">
        Daten
      </h2>
      <div className="space-y-1">
        <Button variant="primary" disabled={empty || status !== null} onClick={() => void backup()}>
          <Archive size={18} aria-hidden="true" />
          Vollständiges Backup
        </Button>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Alle Anleitungen mit Fortschritt, Fotos und Zeitstempeln in einer Datei. Wiederherstellen
          kannst du sie auf der{' '}
          <Link to="/import" className="text-rose-700 underline dark:text-rose-300">
            Importseite
          </Link>
          , auch in einem neuen Konto.
        </p>
        {status && (
          <p role="status" className="text-sm text-stone-600 dark:text-stone-400">
            {status}
          </p>
        )}
        {backupError && <ErrorNotice>{backupError}</ErrorNotice>}
      </div>
      <div className="space-y-1">
        <Button disabled={empty} onClick={exportAll}>
          <Download size={18} aria-hidden="true" />
          Alle Anleitungen exportieren
        </Button>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Nur die Anleitungen als Austauschformat, ohne Fortschritt und Fotos.
        </p>
      </div>
      {error && <ErrorNotice>{error}</ErrorNotice>}
      {!loading && patterns.length === 0 && !error && (
        <p className="text-sm text-stone-500 dark:text-stone-400">
          Noch keine Anleitungen zum Exportieren.
        </p>
      )}
      <ButtonLink to="/trash">
        <Trash2 size={18} aria-hidden="true" />
        Papierkorb{trashed.length > 0 ? ` (${trashed.length})` : ''}
      </ButtonLink>
    </Card>
  )
}
