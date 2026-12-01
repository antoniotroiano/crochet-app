import { render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

// Frische Module je Test: Der Renderer ist dann noch nicht geladen (die Test-Einrichtung lädt ihn sonst vor).
async function fresh() {
  vi.resetModules()
  const [{ default: Markdown }, lib] = await Promise.all([
    import('./Markdown'),
    import('@/lib/markdown'),
  ])
  return { Markdown, lib }
}

beforeEach(() => vi.restoreAllMocks())

describe('Markdown lädt den Renderer bei Bedarf', () => {
  it('zeigt bis dahin den reinen Text und danach das gerenderte Markdown', async () => {
    const { Markdown } = await fresh()
    render(<Markdown source={'## Titel\n\nText mit **fett**'} />)
    expect(screen.getByText(/## Titel/)).toBeInTheDocument() // Rohtext, kein <h2>
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Titel' })).toBeInTheDocument()
    expect(screen.getByText('fett').tagName).toBe('STRONG')
  })

  it('zeigt den Text sicher an (kein HTML im Platzhalter)', async () => {
    const { Markdown } = await fresh()
    const { container } = render(<Markdown source={'<img src=x onerror=alert(1)>'} />)
    expect(container.querySelector('img')).toBeNull()
    expect(container).toHaveTextContent('<img src=x onerror=alert(1)>')
  })

  it('bleibt beim Text, wenn der Renderer nicht geladen werden kann (offline), ohne Absturz', async () => {
    const { Markdown, lib } = await fresh()
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(lib, 'loadMarkdownRenderer').mockRejectedValue(new Error('Failed to fetch'))
    render(<Markdown source="**fett**" />)
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    expect(screen.getByText('**fett**')).toBeInTheDocument()
  })

  it('nutzt einen schon geladenen Renderer sofort', async () => {
    const { Markdown, lib } = await fresh()
    await lib.loadMarkdownRenderer()
    render(<Markdown source="# Sofort" />)
    expect(screen.getByRole('heading', { name: 'Sofort' })).toBeInTheDocument()
  })
})
