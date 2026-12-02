import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import type { PatternImage } from '@/domain/image'
import { downloadTextFile } from '@/lib/download'
import { createEmptyPattern, emptyProgress, type Pattern } from '@/domain/pattern'
import { restorePattern, trashPattern, updateProgress } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import PatternDetailPage from './PatternDetailPage'

vi.mock('@/hooks/usePattern', () => ({
  usePattern: () => ({ pattern, loading: false, error: null }),
}))
vi.mock('@/components/ImageGallery', () => ({ default: () => null }))
vi.mock('@/hooks/usePatternImages', () => ({
  usePatternImages: () => ({ images, loading: false, error: null }),
}))
let heroData: string | null = null
vi.mock('@/hooks/useImageData', () => ({
  useImageData: (_patternId: string, image?: { data?: string }) => ({
    data: image?.data ?? heroData,
    failed: false,
  }),
}))
vi.mock('@/lib/download', async (orig) => ({
  ...(await orig<typeof import('@/lib/download')>()),
  downloadTextFile: vi.fn(),
}))
vi.mock('@/firebase/patternsRepo', () => ({
  updateProgress: vi.fn(() => Promise.resolve()),
  trashPattern: vi.fn(() => Promise.resolve()),
  restorePattern: vi.fn(() => Promise.resolve()),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

const progress = { ...emptyProgress(), rowId: 'b', doneRowIds: ['a'], status: 'in_arbeit' as const }
let pattern: Pattern
let images: PatternImage[] = []
beforeEach(() => {
  vi.clearAllMocks()
  images = []
  heroData = null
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
      { path: '/pattern/:id/crochet', element: <p>Häkelmodus</p> },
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
      'In den Papierkorb',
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

  it('zeigt bei Fotos im neuen Format erst das Vorschaubild, dann das nachgeladene Hauptbild', () => {
    images = [{ id: 'i1', thumb: 'data:thumb-i1', caption: 'Wal fertig' } as PatternImage]
    pattern = { ...pattern, coverImageId: 'i1' }
    renderPage()
    expect(screen.getByRole('img', { name: 'Wal fertig' })).toHaveAttribute('src', 'data:thumb-i1')
  })

  it('nimmt als Titelbild das erste Foto, wenn keins gewählt ist, und zeigt dessen Hauptbild', () => {
    heroData = 'data:main-first'
    images = [{ id: 'i1', thumb: 'data:thumb-i1', caption: 'Erstes' } as PatternImage]
    renderPage()
    expect(screen.getByRole('img', { name: 'Erstes' })).toHaveAttribute('src', 'data:main-first')
  })
})

describe('Detailansicht: Aktuelle Reihe und Angaben', () => {
  it('zeigt die aktuelle Reihe nahe am Button, bei offenen Anleitungen nicht', () => {
    renderPage()
    const box = screen.getByLabelText('Aktuelle Reihe')
    expect(box).toHaveTextContent('R2')
    expect(box).toHaveTextContent('12 fM')
    expect(box).toHaveTextContent('Körper · Schritt 2 von 3')
    cleanup()
    pattern = { ...pattern, progress: emptyProgress() }
    renderPage()
    expect(screen.queryByLabelText('Aktuelle Reihe')).not.toBeInTheDocument()
  })

  it('zeigt Nadel und Garn gleich, die übrigen Angaben unter „Mehr Angaben“', () => {
    pattern = { ...pattern, hookSize: '3 mm', yarn: 'Baumwolle', category: 'Amigurumi' }
    renderPage()
    expect(screen.getByText('3 mm')).toBeVisible()
    const more = screen.getByText('Mehr Angaben').closest('details')!
    expect(more).not.toHaveAttribute('open')
    expect(within(more).getByText('Amigurumi')).toBeInTheDocument()
  })
})

describe('Detailansicht: Reihe antippen', () => {
  it('setzt die Reihe und bietet „Rückgängig“ mit dem alten Stand an', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Reihe wählen:\s*R3/ }))
    expect(updateProgress).not.toHaveBeenCalled() // erst „Hier weiter häkeln“ ändert den Fortschritt
    fireEvent.click(screen.getByRole('button', { name: 'Hier weiter häkeln' }))
    await waitFor(() => expect(updateProgress).toHaveBeenCalledTimes(1))
    expect(vi.mocked(updateProgress).mock.calls[0][2].rowId).toBe('c')

    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('Aktuelle Reihe: R3')
    fireEvent.click(within(toast).getByRole('button', { name: 'Rückgängig' }))
    await waitFor(() => expect(updateProgress).toHaveBeenCalledTimes(2))
    expect(vi.mocked(updateProgress).mock.calls[1]).toEqual(['u1', 'p1', progress])
  })
})

describe('Detailansicht: Papierkorb', () => {
  it('fragt in einem Dialog nach; Abbrechen verschiebt nichts', async () => {
    const router = renderPage()
    openMenu('In den Papierkorb')
    const dialog = screen.getByRole('dialog', { name: 'In den Papierkorb verschieben?' })
    expect(dialog).toHaveTextContent('30 Tage')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trashPattern).not.toHaveBeenCalled()

    openMenu('In den Papierkorb')
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'In den Papierkorb' }),
    )
    await waitFor(() => expect(trashPattern).toHaveBeenCalledWith('u1', 'p1'))
    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
  })

  it('der Toast „Rückgängig“ holt die Anleitung zurück', async () => {
    renderPage()
    openMenu('In den Papierkorb')
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'In den Papierkorb' }),
    )
    const toast = await screen.findByRole('status')
    expect(toast).toHaveTextContent('In den Papierkorb verschoben.')
    fireEvent.click(within(toast).getByRole('button', { name: 'Rückgängig' }))
    await waitFor(() => expect(restorePattern).toHaveBeenCalledWith('u1', 'p1'))
  })

  it('zeigt eine gelöschte Anleitung nur mit Hinweis, Wiederherstellen und Link zum Papierkorb', async () => {
    pattern = { ...pattern, deletedAt: Date.now() - 2 * 24 * 60 * 60 * 1000 }
    renderPage()
    expect(screen.getByRole('status')).toHaveTextContent('liegt im Papierkorb (28 Tage')
    expect(screen.queryByRole('link', { name: 'Weiter häkeln' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Mehr Aktionen' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zum Papierkorb' })).toHaveAttribute('href', '/trash')
    fireEvent.click(screen.getByRole('button', { name: 'Wiederherstellen' }))
    await waitFor(() => expect(restorePattern).toHaveBeenCalledWith('u1', 'p1'))
  })
})

describe('Detailansicht: Anleitung mehrmals häkeln', () => {
  const finishedProgress = {
    ...emptyProgress(),
    rowId: 'c',
    doneRowIds: ['a', 'b', 'c'],
    repeatDone: 1,
    status: 'fertig' as const,
    completedRuns: 2,
    lastCompletedAt: new Date(2026, 11, 3).getTime(),
    rowNotes: { a: 'Fester ziehen' },
  }

  it('zeigt eine fertige Anleitung ohne Haken, mit Durchgängen in den Angaben und „Nochmal häkeln“', () => {
    pattern = { ...pattern, progress: finishedProgress }
    renderPage()
    expect(screen.getByText('Gehäkelt')).toBeInTheDocument()
    expect(screen.getByText('2× · zuletzt am 3.12.2026')).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument() // kein Banner
    expect(screen.queryByText('erledigt')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Weiter häkeln' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nochmal häkeln' })).toBeInTheDocument()
  })

  it('„Nochmal häkeln“ beginnt neu, behält Durchgänge und Notizen und öffnet den Häkelmodus', async () => {
    pattern = { ...pattern, progress: finishedProgress }
    const router = renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Nochmal häkeln' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/pattern/p1/crochet'))
    expect(updateProgress).toHaveBeenCalledWith(
      'u1',
      'p1',
      expect.objectContaining({
        doneRowIds: [],
        status: 'offen',
        completedRuns: 2,
        lastCompletedAt: finishedProgress.lastCompletedAt,
        rowNotes: { a: 'Fester ziehen' },
      }),
    )
  })
})
