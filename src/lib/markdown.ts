/**
 * Markdown wird erst bei Bedarf geladen: `marked` steckt im eigenen Chunk (`markdownRenderer`) und
 * gehört damit nicht zum Start. Bis er da ist (oder wenn er offline fehlt), zeigt `Markdown.tsx` den Text.
 */
export type MarkdownRenderer = (source: string) => string

let renderer: MarkdownRenderer | undefined
let loading: Promise<MarkdownRenderer> | undefined

/** Der Renderer, falls schon geladen. */
export function getMarkdownRenderer(): MarkdownRenderer | undefined {
  return renderer
}

/** Lädt den Renderer (einmal; schlägt der Abruf fehl, klappt ein späterer Aufruf erneut). */
export function loadMarkdownRenderer(): Promise<MarkdownRenderer> {
  loading ??= import('./markdownRenderer')
    .then((m) => (renderer = m.renderMarkdown))
    .catch((e: unknown) => {
      loading = undefined
      throw e
    })
  return loading
}
