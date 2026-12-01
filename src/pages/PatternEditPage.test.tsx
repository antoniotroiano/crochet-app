import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import { createPattern } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import PatternEditPage from './PatternEditPage'

vi.mock('@/firebase/patternsRepo', () => ({
  createPattern: vi.fn(() => ({ id: 'neu1', committed: Promise.resolve() })),
  updatePattern: vi.fn(),
}))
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
