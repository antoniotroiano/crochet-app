import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyPattern } from '@/domain/pattern'
import { downloadTextFile } from '@/lib/download'
import ExportMenu from './ExportMenu'

vi.mock('@/lib/download', async (orig) => ({
  ...(await orig<typeof import('@/lib/download')>()),
  downloadTextFile: vi.fn(),
}))

beforeEach(() => vi.clearAllMocks())

const open = () => screen.getByText('Exportieren').closest('details') as HTMLDetailsElement

describe('ExportMenu', () => {
  it('schließt sich nach der Auswahl', () => {
    render(<ExportMenu pattern={{ ...createEmptyPattern(), title: 'Wal' }} />)
    open().open = true
    fireEvent.click(screen.getByRole('button', { name: 'Als JSON' }))
    expect(downloadTextFile).toHaveBeenCalledOnce()
    expect(open().open).toBe(false)
  })

  it('schließt sich bei Klick außerhalb und mit Esc, nicht bei Klick im Menü', () => {
    render(
      <>
        <p>außen</p>
        <ExportMenu pattern={{ ...createEmptyPattern(), title: 'Wal' }} />
      </>,
    )
    open().open = true
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Als Markdown' }))
    expect(open().open).toBe(true)
    fireEvent.pointerDown(screen.getByText('außen'))
    expect(open().open).toBe(false)
    open().open = true
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(open().open).toBe(false)
  })
})
