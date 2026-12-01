import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as authApi from '@/firebase/auth'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthContext, type AuthState } from '@/hooks/useAuth'
import AppRoutes from '@/routes'

vi.mock('@/firebase/auth', () => ({
  signInWithGoogle: vi.fn(),
  signInWithEmail: vi.fn(),
  signUpWithEmail: vi.fn(),
  sendPasswordReset: vi.fn(),
  signOut: vi.fn(),
  consumeRedirectResult: vi.fn(),
  getAuthInstance: vi.fn(),
  authErrorMessage: (e: unknown) => (e as { message?: string }).message ?? 'Fehler',
}))

const fakeUser = { uid: 'u1', displayName: 'Anna', email: 'a@b.de' } as User
const loggedOut: AuthState = { user: null, loading: false, error: null }
const loggedIn: AuthState = { user: fakeUser, loading: false, error: null }

function renderAt(path: string, auth: AuthState) {
  const router = createMemoryRouter([{ path: '*', element: <AppRoutes /> }], {
    initialEntries: [path],
  })
  return render(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </ToastProvider>,
  )
}

vi.mock('@/firebase/patternsRepo', () => ({
  subscribePatterns: (_uid: string, onNext: (p: unknown[]) => void) => {
    onNext([])
    return () => {}
  },
  createPattern: vi.fn(),
  deletePattern: vi.fn(),
}))

beforeEach(() => vi.clearAllMocks())

describe('Zugriffsschutz', () => {
  it('leitet ohne Anmeldung auf die Anmeldeseite um', () => {
    renderAt('/import', loggedOut)
    expect(screen.getByRole('heading', { name: 'Anmelden' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Abmelden' })).not.toBeInTheDocument()
  })
  it('zeigt während des Ladens nur „Lade …“', () => {
    renderAt('/', { user: null, loading: true, error: null })
    expect(screen.getByText('Lade …')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Anmelden' })).not.toBeInTheDocument()
  })
  it('zeigt angemeldet die Seiten, Navigation und Abmelden', () => {
    renderAt('/import', loggedIn)
    expect(screen.getByRole('heading', { name: 'Importieren' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
    expect(authApi.signOut).toHaveBeenCalledOnce()
  })
  it('leitet die Anmeldeseite angemeldet auf die Startseite', () => {
    renderAt('/login', loggedIn)
    expect(screen.getByRole('heading', { name: 'Meine Anleitungen' })).toBeInTheDocument()
  })
})

describe('Anmeldeseite', () => {
  it('meldet mit E-Mail und Passwort an', async () => {
    vi.mocked(authApi.signInWithEmail).mockResolvedValue()
    renderAt('/login', loggedOut)
    fireEvent.change(screen.getByLabelText('E-Mail'), { target: { value: 'a@b.de' } })
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'geheim12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    await waitFor(() => expect(authApi.signInWithEmail).toHaveBeenCalledWith('a@b.de', 'geheim12'))
  })
  it('zeigt Fehler auf Deutsch', async () => {
    vi.mocked(authApi.signInWithEmail).mockRejectedValue(
      new Error('E-Mail oder Passwort ist falsch.'),
    )
    renderAt('/login', loggedOut)
    fireEvent.change(screen.getByLabelText('E-Mail'), { target: { value: 'a@b.de' } })
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'x' } })
    fireEvent.click(screen.getByRole('button', { name: 'Anmelden' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail oder Passwort ist falsch.')
  })
  it('wechselt zur Registrierung und übergibt den Namen', async () => {
    vi.mocked(authApi.signUpWithEmail).mockResolvedValue()
    renderAt('/login', loggedOut)
    fireEvent.click(screen.getByRole('button', { name: 'Noch kein Konto? Registrieren' }))
    expect(screen.getByRole('heading', { name: 'Registrieren' })).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Name (optional)'), { target: { value: 'Anna' } })
    fireEvent.change(screen.getByLabelText('E-Mail'), { target: { value: 'a@b.de' } })
    fireEvent.change(screen.getByLabelText('Passwort'), { target: { value: 'geheim12' } })
    fireEvent.click(screen.getByRole('button', { name: 'Konto erstellen' }))
    await waitFor(() =>
      expect(authApi.signUpWithEmail).toHaveBeenCalledWith('a@b.de', 'geheim12', 'Anna'),
    )
  })
  it('startet die Google-Anmeldung', async () => {
    vi.mocked(authApi.signInWithGoogle).mockResolvedValue()
    renderAt('/login', loggedOut)
    fireEvent.click(screen.getByRole('button', { name: 'Mit Google anmelden' }))
    await waitFor(() => expect(authApi.signInWithGoogle).toHaveBeenCalledOnce())
  })
  it('„Passwort vergessen“ verlangt eine E-Mail und sendet sonst die Mail', async () => {
    vi.mocked(authApi.sendPasswordReset).mockResolvedValue()
    renderAt('/login', loggedOut)
    fireEvent.click(screen.getByRole('button', { name: 'Passwort vergessen?' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('E-Mail-Adresse')
    expect(authApi.sendPasswordReset).not.toHaveBeenCalled()
    fireEvent.change(screen.getByLabelText('E-Mail'), { target: { value: 'a@b.de' } })
    fireEvent.click(screen.getByRole('button', { name: 'Passwort vergessen?' }))
    await waitFor(() => expect(authApi.sendPasswordReset).toHaveBeenCalledWith('a@b.de'))
    expect(await screen.findByRole('status')).toHaveTextContent('zum Zurücksetzen')
  })
  it('zeigt Fehler einer Redirect-Anmeldung', () => {
    renderAt('/login', { ...loggedOut, error: 'Die Anmeldung wurde abgebrochen.' })
    expect(screen.getByRole('alert')).toHaveTextContent('abgebrochen')
  })
})
