import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import { createEmptyPattern, type Pattern } from '@/domain/pattern'
import { deletePattern, restorePattern } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import TrashPage from './TrashPage'

const DAY = 24 * 60 * 60 * 1000
let trashed: Pattern[] = []
let expired: Pattern[] = []

vi.mock('@/hooks/usePatterns', () => ({
  usePatterns: () => ({ patterns: [], trashed, expired, loading: false, error: null }),
}))
vi.mock('@/firebase/patternsRepo', () => ({
  deletePattern: vi.fn(() => Promise.resolve()),
  restorePattern: vi.fn(() => Promise.resolve()),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }
const make = (id: string, title: string, deletedDaysAgo: number): Pattern => ({
  ...createEmptyPattern(),
  id,
  ownerId: 'u1',
  title,
  createdAt: 1,
  updatedAt: 1,
  deletedAt: Date.now() - deletedDaysAgo * DAY,
})

function renderPage() {
  render(
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <MemoryRouter>
          <TrashPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  trashed = []
  expired = []
})

describe('Papierkorb', () => {
  it('zeigt einen Hinweis, wenn er leer ist', () => {
    renderPage()
    expect(screen.getByText('Der Papierkorb ist leer.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Papierkorb leeren' })).not.toBeInTheDocument()
  })

  it('listet gelöschte Anleitungen mit den verbleibenden Tagen', () => {
    trashed = [make('a', 'Wal', 2), make('b', 'Fuchs', 29)]
    renderPage()
    const items = screen.getAllByRole('listitem')
    expect(items[0]).toHaveTextContent('Wal')
    expect(items[0]).toHaveTextContent('Noch 28 Tage')
    expect(items[1]).toHaveTextContent('Noch 1 Tag bis')
  })

  it('stellt eine Anleitung wieder her', async () => {
    trashed = [make('a', 'Wal', 2)]
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Wiederherstellen' }))
    await waitFor(() => expect(restorePattern).toHaveBeenCalledWith('u1', 'a'))
    expect(await screen.findByText('Wiederhergestellt.')).toBeInTheDocument()
  })

  it('löscht endgültig erst nach Bestätigung', async () => {
    trashed = [make('a', 'Wal', 2)]
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    const dialog = screen.getByRole('dialog', { name: 'Endgültig löschen?' })
    expect(dialog).toHaveTextContent('„Wal“')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(deletePattern).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }))
    fireEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Endgültig löschen' }),
    )
    await waitFor(() => expect(deletePattern).toHaveBeenCalledWith('u1', 'a'))
  })

  it('leert den Papierkorb nach Bestätigung', async () => {
    trashed = [make('a', 'Wal', 2), make('b', 'Fuchs', 3)]
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Papierkorb leeren' }))
    const dialog = screen.getByRole('dialog', { name: 'Papierkorb leeren?' })
    expect(dialog).toHaveTextContent('Alle 2 Anleitungen')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Endgültig löschen' }))
    await waitFor(() => expect(deletePattern).toHaveBeenCalledTimes(2))
    expect(deletePattern).toHaveBeenCalledWith('u1', 'a')
    expect(deletePattern).toHaveBeenCalledWith('u1', 'b')
  })

  it('entfernt abgelaufene Anleitungen beim Öffnen endgültig (einmal je Eintrag)', () => {
    expired = [make('old', 'Uralt', 40)]
    const { unmount } = { unmount: () => {} }
    renderPage()
    expect(deletePattern).toHaveBeenCalledExactlyOnceWith('u1', 'old')
    unmount()
  })
})
