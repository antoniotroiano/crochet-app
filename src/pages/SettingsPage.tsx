import { useState } from 'react'
import { btnPrimary } from '@/components/editor/styles'
import { usePatterns } from '@/hooks/usePatterns'
import { exportCollection } from '@/io/exportCollection'
import { downloadTextFile } from '@/lib/download'

export default function SettingsPage() {
  const { patterns, loading, error } = usePatterns()
  const [done, setDone] = useState<string | null>(null)

  function exportAll() {
    const date = new Date().toISOString().slice(0, 10)
    downloadTextFile(
      `maschenwerk-anleitungen-${date}.json`,
      exportCollection(patterns),
      'application/json',
    )
    setDone(`${patterns.length} Anleitung(en) exportiert.`)
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold">Einstellungen</h1>
      <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="text-lg font-semibold">Daten</h2>
        <p className="text-sm text-stone-600">
          Alle Anleitungen als eine JSON-Datei sichern. Auf der Importseite lässt sie sich wieder
          einlesen. Fortschritt und Fotos sind nicht enthalten.
        </p>
        {error && (
          <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
            {error}
          </p>
        )}
        <button
          type="button"
          disabled={loading || patterns.length === 0}
          onClick={exportAll}
          className={btnPrimary}
        >
          Alle Anleitungen exportieren
        </button>
        {!loading && patterns.length === 0 && !error && (
          <p className="text-sm text-stone-500">Noch keine Anleitungen zum Exportieren.</p>
        )}
        {done && (
          <p role="status" className="text-sm text-stone-600">
            {done}
          </p>
        )}
      </div>
    </section>
  )
}
