import { Marked } from 'marked'

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const SAFE_URL = /^(https?:|mailto:)/i

const marked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    // Rohes HTML im Eingabetext wird als Text angezeigt, nie ausgeführt.
    html({ text }) {
      return escapeHtml(text)
    },
    link({ href, tokens }) {
      if (!SAFE_URL.test(href.trim())) return this.parser.parseInline(tokens)
      return `<a href="${escapeHtml(href)}" target="_blank" rel="noopener noreferrer">${this.parser.parseInline(tokens)}</a>`
    },
    // Keine Fremdbilder (Tracking, Datenschutz): nur der Alternativtext bleibt.
    image({ text }) {
      return escapeHtml(text)
    },
  },
})

/** Markdown → HTML. Eingabe-HTML wird escaped, unsichere Link-Protokolle werden entfernt. */
export function renderMarkdown(source: string): string {
  return marked.parse(source, { async: false })
}
