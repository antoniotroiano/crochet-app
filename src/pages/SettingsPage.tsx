import { btnGhost, btnPrimary } from '@/components/editor/styles'
import { signOut } from '@/firebase/auth'
import { useAuth } from '@/hooks/useAuth'
import { usePatterns } from '@/hooks/usePatterns'
import { exportCollection } from '@/io/exportCollection'
import { downloadTextFile } from '@/lib/download'
import ErrorNotice from '@/components/ui/ErrorNotice'
import { useToast } from '@/components/ui/toast-context'

export default function SettingsPage() {
  const { user } = useAuth()
  const { patterns, loading, error } = usePatterns()
  const toast = useToast()

  function exportAll() {
    const date = new Date().toISOString().slice(0, 10)
    downloadTextFile(
      `maschenwerk-anleitungen-${date}.json`,
      exportCollection(patterns),
      'application/json',
    )
    toast.success(`${patterns.length} Anleitung(en) exportiert.`)
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <div className="space-y-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
        <h2 className="text-lg font-semibold">Daten</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Alle Anleitungen als eine JSON-Datei sichern. Auf der Importseite lässt sie sich wieder
          einlesen. Fortschritt und Fotos sind nicht enthalten.
        </p>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <button
          type="button"
          disabled={loading || patterns.length === 0}
          onClick={exportAll}
          className={btnPrimary}
        >
          Alle Anleitungen exportieren
        </button>
        {!loading && patterns.length === 0 && !error && (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Noch keine Anleitungen zum Exportieren.
          </p>
        )}
      </div>
      <div className="space-y-3 rounded-xl border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 p-4">
        <h2 className="text-lg font-semibold">Konto</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {user?.email ? `Angemeldet als ${user.email}.` : 'Du bist angemeldet.'}
        </p>
        <button type="button" onClick={() => void signOut()} className={btnGhost}>
          Abmelden
        </button>
      </div>
    </section>
  )
}
