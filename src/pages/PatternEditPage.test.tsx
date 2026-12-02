import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import { createEmptyPattern, type Pattern } from '@/domain/pattern'
import { createPattern, restorePattern } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import PatternEditPage from './PatternEditPage'

vi.mock('@/firebase/patternsRepo', () => ({
  createPattern: vi.fn(() => ({ id: 'neu1', committed: Promise.resolve() })),
  updatePattern: vi.fn(),
  restorePattern: vi.fn(() => Promise.resolve()),
}))
let existing: Pattern | null = null
vi.mock('@/hooks/usePattern', () => ({
  usePattern: () => ({ pattern: existing, loading: false, error: null }),
}))
// Die Bildergalerie spricht sonst Firebase an (in CI ohne .env.local nicht konfiguriert).
vi.mock('@/components/ImageGallery', () => ({ default: () => null }))
vi.mock('@/hooks/usePatterns', () => ({
  usePatterns: () => ({ patterns: [], loading: false, error: null }),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>
}

beforeEach(() => vi.clearAllMocks())

describe('Neue Anleitung', () => {
  it('weist auf Fotos nach dem Speichern hin und leitet danach in den Bearbeiten-Modus', async () => {
    const router = createMemoryRouter(
      [
        {
          path: '/new',
          element: (
            <>
              <Where />
              <PatternEditPage />
            </>
          ),
        },
        { path: '/pattern/:id/edit', element: <Where /> },
      ],
      { initialEntries: ['/new'] },
    )
    render(
      <AuthContext.Provider value={auth}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthContext.Provider>,
    )
    expect(
      screen.getByText(/Fotos kannst du nach dem ersten Speichern hinzufügen/),
    ).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Titel'), { target: { value: 'Wal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(createPattern).toHaveBeenCalledOnce())
    await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/pattern/neu1/edit'))
    expect(screen.getByRole('status')).toHaveTextContent('Fotos hinzufügen')
  })
})

describe('Anleitung im Papierkorb bearbeiten', () => {
  const trashed = (): Pattern => ({
    ...createEmptyPattern(),
    id: 'p1',
    ownerId: 'u1',
    title: 'Alter Wal',
    createdAt: 1,
    updatedAt: 2,
    deletedAt: Date.now(),
  })
  function open() {
    const router = createMemoryRouter(
      [{ path: '/pattern/:id/edit', element: <PatternEditPage /> }],
      {
        initialEntries: ['/pattern/p1/edit'],
      },
    )
    render(
      <AuthContext.Provider value={auth}>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </AuthContext.Provider>,
    )
  }

  it('zeigt Hinweis und „Wiederherstellen“, aber kein Formular', async () => {
    existing = trashed()
    open()
    expect(screen.getByRole('status')).toHaveTextContent('liegt im Papierkorb')
    expect(screen.queryByLabelText('Titel')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Wiederherstellen' }))
    await waitFor(() => expect(restorePattern).toHaveBeenCalledWith('u1', 'p1'))
  })
  it('zeigt für eine aktive Anleitung weiter das Formular', () => {
    existing = { ...trashed(), deletedAt: undefined }
    open()
    expect(screen.getByLabelText('Titel')).toHaveValue('Alter Wal')
  })
  it('begrenzt das Titelfeld auf 199 Zeichen', () => {
    existing = { ...trashed(), deletedAt: undefined }
    open()
    expect(screen.getByLabelText('Titel')).toHaveAttribute('maxlength', '199')
  })
})
