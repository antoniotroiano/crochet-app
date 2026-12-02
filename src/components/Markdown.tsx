import { useEffect, useMemo, useState } from 'react'
import { getMarkdownRenderer, loadMarkdownRenderer, type MarkdownRenderer } from '@/lib/markdown'

const CLASSES = [
  'space-y-2 break-words',
  '[&_a]:text-brand-700 dark:[&_a]:text-brand-300 [&_a]:underline',
  '[&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5',
  '[&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-semibold',
  '[&_h1]:mt-3 [&_h2]:mt-3 [&_h3]:mt-2',
  '[&_blockquote]:border-l-4 [&_blockquote]:border-stone-300 dark:[&_blockquote]:border-stone-600 [&_blockquote]:pl-3 [&_blockquote]:italic',
  '[&_code]:rounded [&_code]:bg-stone-100 dark:[&_code]:bg-stone-800 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em]',
  '[&_pre]:overflow-x-auto [&_pre_code]:bg-transparent [&_pre_code]:px-0',
  // Tabellen (z. B. Maße): linksbündig, mit Abstand und feinen Linien statt aneinanderklebender Zellen.
  '[&_table]:w-full [&_table]:border-collapse [&_th]:text-left [&_th]:font-semibold [&_th]:align-bottom [&_td]:align-top',
  '[&_th]:py-1.5 [&_td]:py-1.5 [&_th]:pr-4 [&_td]:pr-4 [&_th:last-child]:pr-0 [&_td:last-child]:pr-0',
  '[&_th]:border-b [&_th]:border-stone-300 dark:[&_th]:border-stone-600 [&_td]:border-b [&_td]:border-stone-100 dark:[&_td]:border-stone-800',
  '[&_strong]:font-semibold [&_hr]:border-stone-200 dark:[&_hr]:border-stone-700',
].join(' ')

/** Markdown-Text. Der Renderer (`marked`) lädt bei Bedarf nach; bis dahin steht der reine Text da. */
export default function Markdown({ source }: { source: string }) {
  const [renderer, setRenderer] = useState<MarkdownRenderer | undefined>(getMarkdownRenderer)

  useEffect(() => {
    if (renderer) return
    let active = true
    loadMarkdownRenderer()
      .then((fn) => active && setRenderer(() => fn))
      .catch((e: unknown) => console.warn('Markdown konnte nicht geladen werden', e))
    return () => {
      active = false
    }
  }, [renderer])

  const html = useMemo(() => (renderer ? renderer(source) : null), [renderer, source])
  if (html === null) return <div className={`${CLASSES} whitespace-pre-wrap`}>{source}</div>
  return (
    <div
      className={CLASSES}
      // Sicher: renderMarkdown escaped HTML und filtert Link-Protokolle.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
