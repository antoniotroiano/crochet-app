import { useMemo } from 'react'
import { renderMarkdown } from '@/lib/markdown'

export default function Markdown({ source }: { source: string }) {
  const html = useMemo(() => renderMarkdown(source), [source])
  return (
    <div
      className="space-y-2 break-words [&_a]:text-rose-700 dark:[&_a]:text-rose-300 [&_a]:underline [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
      // Sicher: renderMarkdown escaped HTML und filtert Link-Protokolle.
      dangerouslySetInnerHTML={{ __html: html }}
    />
  )
}
