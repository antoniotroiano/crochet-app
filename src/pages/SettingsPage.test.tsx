import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import type { PatternImage } from '@/domain/image'
import { createEmptyPattern, type Pattern } from '@/domain/pattern'
import { AuthContext } from '@/hooks/useAuth'
import { downloadTextFile } from '@/lib/download'
import SettingsPage from './SettingsPage'

const m = vi.hoisted(() => ({
  updateDisplayName: vi.fn(),
  changePassword: vi.fn(),
  deleteAccount: vi.fn(),
  fetchImages: vi.fn(),
  signOut: vi.fn(),
  hasPendingWrites: vi.fn(),
}))
let patterns: Pattern[] = []
let trashed: Pattern[] = []

vi.mock('@/firebase/account', async (orig) => ({
  ...(await orig<typeof import('@/firebase/account')>()),
  updateDisplayName: m.updateDisplayName,
  changePassword: m.changePassword,
  deleteAccount: m.deleteAccount,
}))
vi.mock('@/firebase/auth', () => ({
  signOut: m.signOut,
  authErrorMessage: (e: unknown) => (e as { message?: string }).message ?? 'Fehler',
}))
vi.mock('@/firebase/app', () => ({ hasPendingWrites: m.hasPendingWrites }))
vi.mock('@/firebase/imagesRepo', () => ({ fetchImages: m.fetchImages }))
vi.mock('@/hooks/usePatterns', () => ({
  usePatterns: () => ({ patterns, trashed, expired: [], loading: false, error: null }),
}))
vi.mock('@/lib/download', async (orig) => ({
  ...(await orig<typeof import('@/lib/download')>()),
  downloadTextFile: vi.fn(),
}))

const emailUser = {
  uid: 'u1',
  email: 'a@b.de',
  displayName: 'Anna',
  providerData: [{ providerId: 'password' }],
} as unknown as User
const googleUser = { ...emailUser, providerData: [{ providerId: 'google.com' }] } as unknown as User

const pattern = (id: string, title: string): Pattern => ({
  ...createEmptyPattern(),
  id,
  ownerId: 'u1',
  title,
  createdAt: 1,
  updatedAt: 2,
})
const image = (id: string): PatternImage => ({
  id,
  data: 'data:image/webp;base64,AAAA',
  thumb: 'data:image/webp;base64,T',
  width: 10,
  height: 10,
  createdAt: 5,
})

function renderPage(user: User = emailUser) {
  render(
    <AuthContext.Provider value={{ user, loading: false, error: null }}>
      <ToastProvider>
        <MemoryRouter>
          <SettingsPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  document.documentElement.className = ''
  patterns = []
  trashed = []
  m.updateDisplayName.mockResolvedValue(undefined)
  m.changePassword.mockResolvedValue(undefined)
  m.deleteAccount.mockResolvedValue(undefined)
  m.fetchImages.mockResolvedValue([])
})

describe('Einstellungen: Backup', () => {
  it('sperrt Backup und Export ohne Anleitungen', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Vollständiges Backup' })).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Alle Anleitungen exportieren' })).toBeDisabled()
  })

  it('sammelt die Fotos aller Anleitungen und lädt eine Backup-Datei', async () => {
    patterns = [pattern('p1', 'Wal'), pattern('p2', 'Fuchs')]
    m.fetchImages.mockImplementation((_uid: string, id: string) =>
      Promise.resolve(id === 'p1' ? [image('i1'), image('i2')] : []),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Vollständiges Backup' }))
    await waitFor(() => expect(downloadTextFile).toHaveBeenCalledOnce())
    expect(m.fetchImages).toHaveBeenCalledWith('u1', 'p1')
    expect(m.fetchImages).toHaveBeenCalledWith('u1', 'p2')
    const [name, content, mime] = vi.mocked(downloadTextFile).mock.calls[0]
    expect(name).toMatch(/^maschenwerk-backup-\d{4}-\d{2}-\d{2}\.json$/)
    expect(mime).toBe('application/json')
    const data = JSON.parse(content)
    expect(data).toMatchObject({ format: 'crochet-backup', version: 1 })
    expect(data.patterns.map((p: { images: unknown[] }) => p.images.length)).toEqual([2, 0])
    expect(await screen.findByText(/2 Anleitung\(en\), 2 Foto\(s\)/)).toBeInTheDocument()
  })

  it('zeigt einen Fehler, wenn Fotos nicht geladen werden können', async () => {
    patterns = [pattern('p1', 'Wal')]
    m.fetchImages.mockRejectedValue(new Error('Keine Verbindung zum Server.'))
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Vollständiges Backup' }))
    expect(await screen.findByText('Keine Verbindung zum Server.')).toBeInTheDocument()
    expect(downloadTextFile).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Vollständiges Backup' })).toBeEnabled()
  })

  it('verlinkt den Papierkorb mit der Anzahl', () => {
    trashed = [pattern('t1', 'Alt')]
    renderPage()
    expect(screen.getByRole('link', { name: 'Papierkorb (1)' })).toHaveAttribute('href', '/trash')
  })
})

describe('Einstellungen: Design', () => {
  it('wählt Dunkel/Hell/System, merkt es sich und setzt die Klasse', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'System' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Dunkel' }))
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(localStorage.getItem('maschenwerk.theme')).toBe('dark')
    expect(screen.getByRole('button', { name: 'Dunkel' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Hell' }))
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(localStorage.getItem('maschenwerk.theme')).toBe('light')
  })
})

describe('Einstellungen: Konto', () => {
  it('ändert den Anzeigenamen (getrimmt) und sperrt unveränderte oder leere Namen', async () => {
    renderPage()
    const save = screen.getByRole('button', { name: 'Name speichern' })
    expect(save).toBeDisabled()
    const field = screen.getByLabelText('Anzeigename')
    fireEvent.change(field, { target: { value: '   ' } })
    expect(save).toBeDisabled()
    fireEvent.change(field, { target: { value: '  Anna-Lena ' } })
    fireEvent.click(save)
    await waitFor(() => expect(m.updateDisplayName).toHaveBeenCalledWith('  Anna-Lena '))
    expect(await screen.findByText('Name gespeichert.')).toBeInTheDocument()
  })

  it('zeigt Fehler beim Speichern des Namens', async () => {
    m.updateDisplayName.mockRejectedValue(new Error('Keine Verbindung.'))
    renderPage()
    fireEvent.change(screen.getByLabelText('Anzeigename'), { target: { value: 'Neu' } })
    fireEvent.click(screen.getByRole('button', { name: 'Name speichern' }))
    expect(await screen.findByText('Keine Verbindung.')).toBeInTheDocument()
  })
})

describe('Einstellungen: Passwort', () => {
  const fill = (current: string, next: string, repeat: string) => {
    fireEvent.change(screen.getByLabelText('Aktuelles Passwort'), { target: { value: current } })
    fireEvent.change(screen.getByLabelText('Neues Passwort'), { target: { value: next } })
    fireEvent.change(screen.getByLabelText('Neues Passwort wiederholen'), {
      target: { value: repeat },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Passwort ändern' }))
  }

  it('gibt es nur für E-Mail-Konten', () => {
    renderPage(googleUser)
    expect(screen.queryByRole('heading', { name: 'Passwort ändern' })).not.toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Konto' })).toBeInTheDocument()
  })

  it('prüft Länge und Übereinstimmung, ohne etwas zu senden', () => {
    renderPage()
    fill('alt123', 'kurz', 'kurz')
    expect(screen.getByRole('alert')).toHaveTextContent('mindestens 10 Zeichen')
    fill('alt123', 'neu1234567', 'anders')
    expect(screen.getByRole('alert')).toHaveTextContent('stimmen nicht überein')
    expect(m.changePassword).not.toHaveBeenCalled()
  })

  it('ändert das Passwort und leert die Felder', async () => {
    renderPage()
    fill('alt123', 'neu1234567', 'neu1234567')
    await waitFor(() => expect(m.changePassword).toHaveBeenCalledWith('alt123', 'neu1234567'))
    expect(await screen.findByText('Passwort geändert.')).toBeInTheDocument()
    expect(screen.getByLabelText('Aktuelles Passwort')).toHaveValue('')
  })

  it('zeigt Fehler (z. B. falsches Passwort) und behält die Eingabe', async () => {
    m.changePassword.mockRejectedValue(new Error('E-Mail oder Passwort ist falsch.'))
    renderPage()
    fill('falsch', 'neu1234567', 'neu1234567')
    expect(await screen.findByText('E-Mail oder Passwort ist falsch.')).toBeInTheDocument()
    expect(screen.getByLabelText('Aktuelles Passwort')).toHaveValue('falsch')
  })
})

describe('Einstellungen: Konto löschen', () => {
  it('fragt das Passwort ab und löscht erst nach Bestätigung', async () => {
    renderPage()
    expect(m.deleteAccount).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Konto löschen …' }))
    const dialog = screen.getByRole('dialog', { name: 'Konto endgültig löschen?' })
    fireEvent.change(within(dialog).getByLabelText('Passwort'), { target: { value: 'geheim' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Konto endgültig löschen' }))
    await waitFor(() => expect(m.deleteAccount).toHaveBeenCalledWith('geheim'))
    expect(await screen.findByText(/Konto und alle Daten wurden gelöscht/)).toBeInTheDocument()
  })

  it('bei Google-Konten ohne Passwortfeld (Re-Auth per Popup)', async () => {
    renderPage(googleUser)
    fireEvent.click(screen.getByRole('button', { name: 'Konto löschen …' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).queryByLabelText('Passwort')).not.toBeInTheDocument()
    expect(dialog).toHaveTextContent('Google')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Konto endgültig löschen' }))
    await waitFor(() => expect(m.deleteAccount).toHaveBeenCalledWith(undefined))
  })

  it('zeigt Fehler im Dialog und lässt sich abbrechen', async () => {
    m.deleteAccount.mockRejectedValue(
      new Error('Zum Löschen des Kontos brauchst du eine Internetverbindung.'),
    )
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Konto löschen …' }))
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Passwort'), { target: { value: 'x' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Konto endgültig löschen' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Internetverbindung')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Einstellungen: Abmelden', () => {
  it('meldet sofort ab, wenn nichts aussteht', async () => {
    m.hasPendingWrites.mockResolvedValue(false)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
    await waitFor(() => expect(m.signOut).toHaveBeenCalledOnce())
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('fragt bei ausstehenden Änderungen erst nach und meldet nur nach Bestätigung ab', async () => {
    m.hasPendingWrites.mockResolvedValue(true)
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Nicht gespeicherte Änderungen gehen verloren')
    expect(m.signOut).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Abbrechen' }))
    expect(m.signOut).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Abmelden' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Trotzdem abmelden' }))
    await waitFor(() => expect(m.signOut).toHaveBeenCalledOnce())
  })
})
