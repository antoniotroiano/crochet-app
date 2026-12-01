import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from '@/components/ui/Toast'
import { createEmptyPattern, emptyProgress, type Pattern } from '@/domain/pattern'
import { restoreBackup } from '@/firebase/backupRepo'
import { AuthContext } from '@/hooks/useAuth'
import { exportBackup } from '@/io/backup'
import ImportPage from './ImportPage'

let existing: { id: string }[] = []
vi.mock('@/hooks/usePatterns', () => ({
  usePatterns: () => ({
    patterns: existing,
    trashed: [],
    expired: [],
    loading: false,
    error: null,
  }),
}))
vi.mock('@/firebase/patternsRepo', () => ({ createPattern: vi.fn() }))
vi.mock('@/firebase/backupRepo', () => ({
  restoreBackup: vi.fn(() => ({
    restored: 1,
    skipped: 0,
    images: 1,
    committed: Promise.resolve(),
  })),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

const pattern = (id: string, title: string): Pattern => ({
  ...createEmptyPattern(),
  id,
  ownerId: 'u1',
  title,
  progress: { ...emptyProgress(), freeCounter: 3 },
  createdAt: 1,
  updatedAt: 2,
})
const image = {
  id: 'i1',
  data: 'data:image/webp;base64,AAAA',
  thumb: 'data:image/webp;base64,T',
  width: 10,
  height: 10,
  createdAt: 5,
}
const backupText = (patterns: Pattern[]) =>
  exportBackup(patterns, { p1: [image] }, new Date('2026-12-01T10:00:00Z'))

function renderPage() {
  render(
    <AuthContext.Provider value={auth}>
      <ToastProvider>
        <MemoryRouter>
          <ImportPage />
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  )
}
function paste(text: string) {
  fireEvent.change(screen.getByLabelText('Anleitung als JSON oder Markdown'), {
    target: { value: text },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Einlesen' }))
}
const card = () => screen.getByRole('region', { name: 'Backup' })

beforeEach(() => {
  vi.clearAllMocks()
  existing = []
})

describe('Backup wiederherstellen', () => {
  it('erkennt ein Backup, zeigt Zusammenfassung und legt keine normalen Einträge an', () => {
    renderPage()
    paste(backupText([pattern('p1', 'Wal'), pattern('p2', 'Fuchs')]))
    expect(card()).toHaveTextContent('2 Anleitung(en), 1 Foto(s)')
    expect(card()).toHaveTextContent('erstellt am 1.12.2026')
    expect(within(card()).getAllByText('Neu')).toHaveLength(2)
    expect(screen.queryByText(/Vorschau \(/)).not.toBeInTheDocument()
    expect(screen.queryByRole('group')).not.toBeInTheDocument() // keine Dubletten-Auswahl
  })

  it('stellt wieder her, meldet das Ergebnis und schließt die Vorschau', async () => {
    renderPage()
    paste(backupText([pattern('p1', 'Wal')]))
    fireEvent.click(screen.getByRole('button', { name: '1 Anleitung(en) wiederherstellen' }))
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledOnce())
    const [uid, items, ids, mode] = vi.mocked(restoreBackup).mock.calls[0]
    expect(uid).toBe('u1')
    expect(items).toHaveLength(1)
    expect(items[0]).toMatchObject({ id: 'p1', title: 'Wal', progress: { freeCounter: 3 } })
    expect(items[0].images).toHaveLength(1)
    expect([...ids]).toEqual([])
    expect(mode).toBe('skip')
    expect(await screen.findByText('1 Anleitung(en) wiederhergestellt.')).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Backup' })).not.toBeInTheDocument()
  })

  it('sperrt einen zweiten Klick (nur ein Wiederherstellen)', async () => {
    renderPage()
    paste(backupText([pattern('p1', 'Wal')]))
    const button = screen.getByRole('button', { name: '1 Anleitung(en) wiederherstellen' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByText('1 Anleitung(en) wiederhergestellt.')
    expect(restoreBackup).toHaveBeenCalledOnce()
  })

  it('erkennt Dubletten: standardmäßig überspringen, auf Wunsch als Kopie', async () => {
    existing = [{ id: 'p1' }]
    renderPage()
    paste(backupText([pattern('p1', 'Wal'), pattern('p2', 'Fuchs')]))
    expect(within(card()).getByText('Schon vorhanden')).toBeInTheDocument()
    expect(within(card()).getByText('Neu')).toBeInTheDocument()
    expect(card()).toHaveTextContent('1 Anleitung(en) gibt es schon')
    expect(screen.getByRole('radio', { name: 'Überspringen' })).toBeChecked()
    fireEvent.click(screen.getByRole('radio', { name: 'Als Kopie anlegen' }))
    fireEvent.click(screen.getByRole('button', { name: '2 Anleitung(en) wiederherstellen' }))
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledOnce())
    expect(vi.mocked(restoreBackup).mock.calls[0][3]).toBe('copy')
    expect([...vi.mocked(restoreBackup).mock.calls[0][2]]).toEqual(['p1'])
  })

  it('sperrt das Wiederherstellen, wenn beim Überspringen nichts übrig bleibt', () => {
    existing = [{ id: 'p1' }]
    renderPage()
    paste(backupText([pattern('p1', 'Wal')]))
    expect(screen.getByRole('button', { name: '0 Anleitung(en) wiederherstellen' })).toBeDisabled()
  })

  it('zeigt ungültige Einträge mit Fehler und stellt die gültigen wieder her', async () => {
    renderPage()
    const text = JSON.stringify({
      format: 'crochet-backup',
      version: 1,
      patterns: [
        JSON.parse(backupText([pattern('p1', 'Wal')])).patterns[0],
        { id: 'x', title: '' },
      ],
    })
    paste(text)
    expect(within(card()).getByText('Fehler')).toBeInTheDocument()
    expect(within(card()).getByRole('alert')).toHaveTextContent('patterns[1]')
    fireEvent.click(screen.getByRole('button', { name: '1 Anleitung(en) wiederherstellen' }))
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledOnce())
    expect(vi.mocked(restoreBackup).mock.calls[0][1]).toHaveLength(1)
  })

  it('lehnt eine unbekannte Backup-Version ab', () => {
    renderPage()
    paste('{"format":"crochet-backup","version":9,"patterns":[]}')
    expect(card()).toHaveTextContent('Backup-Version wird nicht unterstützt')
    expect(screen.queryByRole('button', { name: /wiederherstellen/ })).not.toBeInTheDocument()
    fireEvent.click(within(card()).getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByRole('region', { name: 'Backup' })).not.toBeInTheDocument()
  })

  it('zeigt einen Fehler beim Wiederherstellen und erlaubt einen neuen Versuch', async () => {
    vi.mocked(restoreBackup).mockImplementationOnce(() => {
      throw new Error('Keine Berechtigung.')
    })
    renderPage()
    paste(backupText([pattern('p1', 'Wal')]))
    const button = screen.getByRole('button', { name: '1 Anleitung(en) wiederherstellen' })
    fireEvent.click(button)
    expect(await screen.findByText('Keine Berechtigung.')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: '1 Anleitung(en) wiederherstellen' }))
    await waitFor(() => expect(restoreBackup).toHaveBeenCalledTimes(2))
  })

  it('verwirft die Vorschau mit dem Schließen-Button', () => {
    renderPage()
    paste(backupText([pattern('p1', 'Wal')]))
    fireEvent.click(screen.getByRole('button', { name: 'Backup verwerfen' }))
    expect(screen.queryByRole('region', { name: 'Backup' })).not.toBeInTheDocument()
    expect(restoreBackup).not.toHaveBeenCalled()
  })
})
