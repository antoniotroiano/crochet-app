// TEMPORÄR (P5): Debug-Liste mit „Test-Anleitung anlegen“. Wird in P7 durch PatternListPage ersetzt.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import walJson from '@/io/__fixtures__/wal.json?raw'
import { importJson } from '@/io/importJson'
import { createPattern, deletePattern } from '@/firebase/patternsRepo'
import { useAuth } from '@/hooks/useAuth'
import { usePatterns } from '@/hooks/usePatterns'
import { awaitIfOnline } from '@/lib/online'

export default function DebugListPage() {
  const { user } = useAuth()
  const { patterns, loading, error } = usePatterns()
  const [message, setMessage] = useState<string | null>(null)

  async function addTestPattern() {
    if (!user) return
    const imported = importJson(walJson)
    if (!imported.ok) return
    const time = new Date().toLocaleTimeString('de-DE')
    try {
      const { committed } = createPattern(user.uid, {
        ...imported.value,
        title: `Test-Anleitung ${time}`,
      })
      await awaitIfOnline(committed)
      setMessage(null)
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Anlegen fehlgeschlagen.')
    }
  }

  async function remove(id: string) {
    if (!user) return
    try {
      await awaitIfOnline(deletePattern(user.uid, id))
    } catch (e) {
      setMessage(e instanceof Error ? e.message : 'Löschen fehlgeschlagen.')
    }
  }

  return (
    <section>
      <h1 className="text-2xl font-bold">Meine Anleitungen</h1>
      <p className="mt-1 text-sm text-stone-500">Debug-Ansicht (P5), wird in P7 ersetzt.</p>
      <button
        type="button"
        className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-rose-600 px-4 text-white"
        onClick={() => void addTestPattern()}
      >
        Test-Anleitung anlegen
      </button>
      {(error || message) && (
        <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error ?? message}
        </p>
      )}
      {loading && <p className="mt-4 text-stone-500">Lade …</p>}
      {!loading && !error && patterns.length === 0 && (
        <p className="mt-4 text-stone-500">Noch keine Anleitungen.</p>
      )}
      <ul className="mt-4 space-y-2">
        {patterns.map((p) => (
          <li
            key={p.id}
            className="flex items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white p-3"
          >
            <div className="min-w-0">
              <Link to={`/pattern/${p.id}`} className="font-medium text-rose-700">
                {p.title}
              </Link>
              <p className="text-xs text-stone-500">
                {new Date(p.updatedAt).toLocaleString('de-DE')} · {p.sections.length} Abschnitt(e)
              </p>
            </div>
            <button
              type="button"
              className="min-h-11 rounded-lg px-3 text-sm text-stone-600 hover:bg-stone-100"
              onClick={() => void remove(p.id)}
            >
              Löschen
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
