import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import type { PatternImage } from '@/domain/image'
import { downloadTextFile } from '@/lib/download'
import { createEmptyPattern, emptyProgress, type Pattern } from '@/domain/pattern'
import { deletePattern, updateProgress } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import PatternDetailPage from './PatternDetailPage'

vi.mock('@/hooks/usePattern', () => ({
  usePattern: () => ({ pattern, loading: false, error: null }),
}))
vi.mock('@/components/ImageGallery', () => ({ default: () => null }))
vi.mock('@/hooks/usePatternImages', () => ({
  usePatternImages: () => ({ images, loading: false, error: null }),
}))
vi.mock('@/lib/download', async (orig) => ({
  ...(await orig<typeof import('@/lib/download')>()),
  downloadTextFile: vi.fn(),
}))
vi.mock('@/firebase/patternsRepo', () => ({
  updateProgress: vi.fn(() => Promise.resolve()),
  deletePattern: vi.fn(() => Promise.resolve()),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

const progress = { ...emptyProgress(), rowId: 'b', doneRowIds: ['a'], status: 'in_arbeit' as const }
let pattern: Pattern
let images: PatternImage[] = []
beforeEach(() => {
  vi.clearAllMocks()
  images = []
  pattern = {
    ...createEmptyPattern(),
    id: 'p1',
    ownerId: 'u1',
    title: 'Kleiner Wal',
    createdAt: 1,
    updatedAt: 1,
    progress,
    sections: [
      {
        id: 's1',
        title: 'Körper',
        rows: [
          { id: 'a', label: 'R1', instruction: '6 fM' },
          { id: 'b', label: 'R2', instruction: '12 fM' },
          { id: 'c', label: 'R3', instruction: '18 fM' },
        ],
      },
    ],
  }
})

function renderPage() {
  const router = createMemoryRouter(
    [
      { path: '/pattern/:id', element: <PatternDetailPage /> },
      { path: '/', element: <p>Liste</p> },
    ],
    { initialEntries: ['/pattern/p1'] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </AuthContext.Provider>,
  )
  return router
}

const openMenu = (item: string) => {
  fireEvent.click(screen.getByRole('button', { name: 'Mehr Aktionen' }))
  fireEvent.click(screen.getByRole('menuitem', { name: item }))
}

describe('Detailansicht: Aktionen', () => {
  it('hat „Weiter häkeln“ und „Bearbeiten“ offen, Export und Löschen im „⋯“-Menü', () => {
    renderPage()
    expect(screen.getByRole('link', { name: 'Weiter häkeln' })).toHaveAttribute(
      'href',
      '/pattern/p1/crochet',
    )
    expect(screen.getByRole('link', { name: 'Bearbeiten' })).toBeInTheDocument()
    expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Mehr Aktionen' }))
    expect(screen.getAllByRole('menuitem').map((e) => e.textContent)).toEqual([
      'Als JSON exportieren',
      'Als Markdown exportieren',
      'Löschen',
    ])
  })

  it('exportiert JSON und Markdown mit sicherem Dateinamen und schließt das Menü', () => {
    pattern = { ...pattern, title: 'Süßer Bär' }
    renderPage()
    openMenu('Als JSON exportieren')
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    openMenu('Als Markdown exportieren')
    expect(downloadTextFile).toHaveBeenCalledWith(
      'suesser-baer.json',
      expect.stringContaining('"Süßer Bär"'),
      'application/json',
    )
    expect(downloadTextFile).toHaveBeenCalledWith(
      'suesser-baer.md',
      expect.any(String),
      'text/markdown',
    )
  })

  it('zeigt das Titelbild groß oben, wenn eines da ist', () => {
    images = [
      {
        id: 'i1',
        data: 'data:image/jpeg;base64,AAAA',
        thumb: 't',
        caption: 'Wal fertig',
      } as PatternImage,
    ]
    pattern = { ...pattern, coverImageId: 'i1' }
    renderPage()
    expect(screen.getByRole('img', { name: 'Wal fertig' })).toHaveAttribute(
      'src',
      'data:image/jpeg;base64,AAAA',
    )
  })
})

describe('Detailansicht: Reihe antippen', () => {
  it('setzt die Reihe und bietet „Rückgängig“ mit dem alten Stand an', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Als aktuelle Reihe setzen:\s*R3/ }))
    await waitFor(() => expect(updateProgress).toHaveBeenCalledTimes(1))
    expect(vi.mocked(updateProgress).mock.calls[0][2].rowId).toBe('c')

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('Aktuelle Reihe: R3')
    fireEvent.click(within(toast).getByRole('button', { name: 'Rückgängig' }))
    await waitFor(() => expect(updateProgress).toHaveBeenCalledTimes(2))
    expect(vi.mocked(updateProgress).mock.calls[1]).toEqual(['u1', 'p1', progress])
  })
})

describe('Detailansicht: Löschen', () => {
  it('fragt in einem Dialog nach; Abbrechen löscht nichts', async () => {
    const router = renderPage()
    openMenu('Löschen')
    const dialog = screen.getByRole('dialog', { name: 'Anleitung löschen?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(deletePattern).not.toHaveBeenCalled()

    openMenu('Löschen')
    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    await waitFor(() => expect(deletePattern).toHaveBeenCalledWith('u1', 'p1'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })
})
