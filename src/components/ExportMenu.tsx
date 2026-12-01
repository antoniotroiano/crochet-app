import { useEffect, useRef } from 'react'
import type { PatternDraft } from '@/domain/pattern'
import { exportJson } from '@/io/exportJson'
import { exportMarkdown } from '@/io/exportMarkdown'
import { downloadTextFile, safeFileName } from '@/lib/download'

const item =
  'flex min-h-11 w-full items-center px-4 text-left text-sm text-stone-700 dark:text-stone-300 hover:bg-stone-100 dark:hover:bg-stone-800'

/** „Exportieren“-Auswahl: Anleitung als JSON oder Markdown herunterladen. */
export default function ExportMenu({ pattern }: { pattern: PatternDraft }) {
  const base = safeFileName(pattern.title)
  const ref = useRef<HTMLDetailsElement>(null)

  // Schließt bei Klick/Tipp außerhalb und mit Esc.
  useEffect(() => {
    const close = () => ref.current?.removeAttribute('open')
    const onPointer = (e: Event) => {
      if (ref.current?.open && !ref.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) close()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [])

  function download(fileName: string, text: string, mime: string) {
    downloadTextFile(fileName, text, mime)
    ref.current?.removeAttribute('open')
  }

  return (
    <details ref={ref} className="relative">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-stone-300 dark:border-stone-600 bg-white dark:bg-stone-900 px-4 text-sm font-medium text-stone-700 dark:text-stone-300">
        Exportieren
      </summary>
      <div className="absolute left-0 z-10 mt-1 w-44 overflow-hidden rounded-lg border border-stone-200 dark:border-stone-700 bg-white dark:bg-stone-900 shadow-lg">
        <button
          type="button"
          className={item}
          onClick={() => download(`${base}.json`, exportJson(pattern), 'application/json')}
        >
          Als JSON
        </button>
        <button
          type="button"
          className={item}
          onClick={() => download(`${base}.md`, exportMarkdown(pattern), 'text/markdown')}
        >
          Als Markdown
        </button>
      </div>
    </details>
  )
}
