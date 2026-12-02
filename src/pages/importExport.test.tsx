import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyPattern, type PatternDraft } from '@/domain/pattern'
import { createPattern } from '@/firebase/patternsRepo'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthContext } from '@/hooks/useAuth'
import { exportCollection } from '@/io/exportCollection'
import { downloadTextFile } from '@/lib/download'
import walJson from '@/io/__fixtures__/wal.json?raw'
import ImportPage from './ImportPage'
import SettingsPage from './SettingsPage'

vi.mock('@/firebase/patternsRepo', () => ({
  createPattern: vi.fn(() => ({ id: 'neu1', committed: Promise.resolve() })),
}))
vi.mock('@/lib/download', async (orig) => ({
  ...(await orig<typeof import('@/lib/download')>()),
  downloadTextFile: vi.fn(),
}))
const stored: PatternDraft[] = []
vi.mock('@/hooks/usePatterns', () => ({
  usePatterns: () => ({ patterns: stored, trashed: [], expired: [], loading: false, error: null }),
}))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

function Where() {
  const l = useLocation()
  return <p data-testid="where">{l.pathname}</p>
}

function renderPage(element: React.ReactNode) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            {element}
            <Where />
          </>
        ),
      },
      { path: '/new', element: <Where /> },
    ],
    { initialEntries: ['/'] },
  )
  render(
    <ToastProvider>
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>
    </ToastProvider>,
  )
  return router
}

const paste = (value: string) => {
  fireEvent.change(screen.getByLabelText('Anleitung als JSON oder Markdown'), { target: { value } })
  fireEvent.click(screen.getByRole('button', { name: 'Einlesen' }))
}

beforeEach(() => {
  vi.clearAllMocks()
  stored.length = 0
})

describe('ImportPage', () => {
  it('liest eingefügtes JSON ein, zeigt die Vorschau und speichert als Import', async () => {
    renderPage(<ImportPage />)
    paste(walJson)
    const list = screen.getByRole('region', { name: 'Eingelesene Anleitungen' })
    expect(within(list).getAllByText('Kleiner Wal').length).toBeGreaterThan(0)
    fireEvent.click(within(list).getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(within(list).getByText('Gespeichert')).toBeInTheDocument())
    expect(createPattern).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ title: 'Kleiner Wal', source: 'import' }),
    )
    expect(within(list).getByRole('link', { name: 'Öffnen' })).toHaveAttribute(
      'href',
      '/pattern/neu1',
    )
  })

  it('legt bei Doppelklick auf „Speichern“ nur eine Anleitung an', async () => {
    renderPage(<ImportPage />)
    paste(walJson)
    const button = screen.getByRole('button', { name: 'Speichern' })
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByText('Gespeichert')
    expect(createPattern).toHaveBeenCalledTimes(1)
  })

  it('zeigt Fehler mit Pfad und bietet kein Speichern an', () => {
    renderPage(<ImportPage />)
    paste('{"description":"ohne Titel"}')
    expect(screen.getByRole('alert')).toHaveTextContent('title')
    expect(screen.queryByRole('button', { name: 'Speichern' })).not.toBeInTheDocument()
  })

  it('liest mehrere Dateien und speichert alle gültigen', async () => {
    renderPage(<ImportPage />)
    const ok = new File([walJson], 'wal.json', { type: 'application/json' })
    const bad = new File(['kein json'], 'kaputt.json')
    // jsdom: File.text() ist nicht überall vorhanden
    for (const f of [ok, bad]) f.text = () => Promise.resolve(f === ok ? walJson : 'kein json')
    fireEvent.change(screen.getByLabelText('Dateien auswählen'), { target: { files: [ok, bad] } })
    await screen.findByText('3. Prüfen und speichern (2)')
    expect(
      screen.queryByRole('button', { name: /Alle gültigen speichern/ }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(createPattern).toHaveBeenCalledTimes(1))
    expect(screen.getAllByText('Fehler').length).toBe(1)
  })

  it('erkennt eine Sammlung und legt je Anleitung einen Eintrag an', async () => {
    renderPage(<ImportPage />)
    const wal = { ...createEmptyPattern(), title: 'A' }
    paste(exportCollection([wal, { ...wal, title: 'B' }]))
    expect(screen.getByText('3. Prüfen und speichern (2)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Alle gültigen speichern (2)' }))
    await waitFor(() => expect(createPattern).toHaveBeenCalledTimes(2))
    expect(screen.getAllByText('Gespeichert')).toHaveLength(2)
  })

  it('„Im Editor öffnen“ wechselt zu /new', async () => {
    const router = renderPage(<ImportPage />)
    paste(walJson)
    fireEvent.click(screen.getByRole('button', { name: 'Im Editor öffnen' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/new'))
    expect((router.state.location.state as { draft: PatternDraft }).draft.title).toBe('Kleiner Wal')
  })

  it('zeigt eine Zusammenfassung und erkennt einen Code-Block aus dem Chat', () => {
    renderPage(<ImportPage />)
    paste(
      '```json\n' +
        JSON.stringify({
          title: 'Kleiner Wal',
          sections: [{ title: 'K', rows: [{ instruction: 'x' }, { instruction: 'y' }] }],
        }) +
        '\n```',
    )
    const list = screen.getByRole('region', { name: 'Eingelesene Anleitungen' })
    expect(list).toHaveTextContent('Erkannt: 1 Abschnitt(e), 2 Reihe(n)')
    expect(list).toHaveTextContent('Code-Block aus dem Chat erkannt und entfernt.')
  })

  it('„Beispiel einfügen“ füllt das Feld mit einem gültigen Beispiel', () => {
    renderPage(<ImportPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Beispiel einfügen' }))
    fireEvent.click(screen.getByRole('button', { name: 'Einlesen' }))
    const list = screen.getByRole('region', { name: 'Eingelesene Anleitungen' })
    expect(list).toHaveTextContent('Beispiel: Kleiner Ball')
    expect(within(list).getByRole('button', { name: 'Speichern' })).toBeEnabled()
  })

  it('setzt den Wunsch in den KI-Prompt ein', () => {
    renderPage(<ImportPage />)
    fireEvent.change(screen.getByLabelText('Dein Wunsch'), {
      target: { value: 'Amigurumi-Fuchs, 15 cm' },
    })
    expect((screen.getByLabelText('Prompt') as HTMLTextAreaElement).value).toContain(
      'Erstelle eine Häkelanleitung für: Amigurumi-Fuchs, 15 cm',
    )
  })
})

describe('Export', () => {
  it('Einstellungen exportieren alle Anleitungen als Sammlung', () => {
    stored.push({ ...createEmptyPattern(), title: 'A' }, { ...createEmptyPattern(), title: 'B' })
    renderPage(<SettingsPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Alle Anleitungen exportieren' }))
    const [name, content] = vi.mocked(downloadTextFile).mock.calls[0]
    expect(name).toMatch(/^maschenwerk-anleitungen-\d{4}-\d{2}-\d{2}\.json$/)
    expect(JSON.parse(content)).toMatchObject({ format: 'crochet-pattern-collection', version: 1 })
    expect(JSON.parse(content).patterns).toHaveLength(2)
  })

  it('Einstellungen: ohne Anleitungen ist der Export aus', () => {
    renderPage(<SettingsPage />)
    expect(screen.getByRole('button', { name: 'Alle Anleitungen exportieren' })).toBeDisabled()
  })
})
