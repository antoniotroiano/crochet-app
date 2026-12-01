/** BOM entfernen, Zeilenenden vereinheitlichen, äußeren Code-Zaun (```) entfernen. */
export function prepareText(text: string): string {
  const noBom = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
  const t = noBom.replace(/\r\n?/g, '\n').trim()
  const fenced = /^```[\w-]*\n([\s\S]*?)\n```$/.exec(t)
  return fenced ? fenced[1].trim() : t
}

/** Holt JSON aus KI-Antworten: reines JSON, Code-Zaun irgendwo im Text, oder erstes `{` bis letztes `}`. */
export function extractJsonText(text: string): string {
  const t = prepareText(text)
  if (t.startsWith('{')) return t
  const fenced = /```(?:json)?\s*\n([\s\S]*?)\n```/i.exec(t)
  if (fenced) return fenced[1].trim()
  const start = t.indexOf('{')
  const end = t.lastIndexOf('}')
  return start >= 0 && end > start ? t.slice(start, end + 1) : t
}
