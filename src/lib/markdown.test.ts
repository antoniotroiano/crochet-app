import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './markdownRenderer'

describe('renderMarkdown', () => {
  it('rendert Markdown', () => {
    const html = renderMarkdown('**fett** und\n\n- eins\n- zwei')
    expect(html).toContain('<strong>fett</strong>')
    expect(html).toContain('<li>eins</li>')
  })
  it('escaped rohes HTML', () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\nText <img src=x onerror=alert(1)>')
    expect(html).not.toContain('<script')
    expect(html).not.toContain('<img')
    expect(html).toContain('&lt;script&gt;')
  })
  it('entfernt javascript:-Links, erlaubt https', () => {
    expect(renderMarkdown('[x](javascript:alert(1))')).not.toContain('href')
    const ok = renderMarkdown('[x](https://example.com)')
    expect(ok).toContain('href="https://example.com"')
    expect(ok).toContain('rel="noopener noreferrer"')
  })
  it('zeigt keine Bilder', () => {
    expect(renderMarkdown('![Katze](https://example.com/a.png)')).not.toContain('<img')
  })
})
