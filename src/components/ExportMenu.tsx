import type { PatternDraft } from '@/domain/pattern'
import { exportJson } from '@/io/exportJson'
import { exportMarkdown } from '@/io/exportMarkdown'
import { downloadTextFile, safeFileName } from '@/lib/download'

const item =
  'flex min-h-11 w-full items-center px-4 text-left text-sm text-stone-700 hover:bg-stone-100'

/** „Exportieren“-Auswahl: Anleitung als JSON oder Markdown herunterladen. */
export default function ExportMenu({ pattern }: { pattern: PatternDraft }) {
  const base = safeFileName(pattern.title)
  return (
    <details className="relative">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center rounded-lg border border-stone-300 bg-white px-4 text-sm font-medium text-stone-700">
        Exportieren
      </summary>
      <div className="absolute left-0 z-10 mt-1 w-44 overflow-hidden rounded-lg border border-stone-200 bg-white shadow-lg">
        <button
          type="button"
          className={item}
          onClick={() => downloadTextFile(`${base}.json`, exportJson(pattern), 'application/json')}
        >
          Als JSON
        </button>
        <button
          type="button"
          className={item}
          onClick={() => downloadTextFile(`${base}.md`, exportMarkdown(pattern), 'text/markdown')}
        >
          Als Markdown
        </button>
      </div>
    </details>
  )
}
