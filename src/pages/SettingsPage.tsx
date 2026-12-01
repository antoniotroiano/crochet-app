import { Download, LogOut } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import Card from '@/components/ui/Card'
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
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Daten</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          Alle Anleitungen als eine JSON-Datei sichern. Auf der Importseite lässt sie sich wieder
          einlesen. Fortschritt und Fotos sind nicht enthalten.
        </p>
        {error && <ErrorNotice>{error}</ErrorNotice>}
        <Button variant="primary" disabled={loading || patterns.length === 0} onClick={exportAll}>
          <Download size={18} aria-hidden="true" />
          Alle Anleitungen exportieren
        </Button>
        {!loading && patterns.length === 0 && !error && (
          <p className="text-sm text-stone-500 dark:text-stone-400">
            Noch keine Anleitungen zum Exportieren.
          </p>
        )}
      </Card>
      <Card className="space-y-3">
        <h2 className="text-lg font-semibold">Konto</h2>
        <p className="text-sm text-stone-600 dark:text-stone-400">
          {user?.email ? `Angemeldet als ${user.email}.` : 'Du bist angemeldet.'}
        </p>
        <Button onClick={() => void signOut()}>
          <LogOut size={18} aria-hidden="true" />
          Abmelden
        </Button>
      </Card>
    </section>
  )
}
