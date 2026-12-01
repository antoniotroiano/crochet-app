import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { createMemoryRouter, RouterProvider } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SectionView from '@/components/SectionView'
import { createEmptyPattern, emptyProgress, type Pattern } from '@/domain/pattern'
import { updateProgress } from '@/firebase/patternsRepo'
import { AuthContext } from '@/hooks/useAuth'
import CrochetModePage from './CrochetModePage'

let current: { pattern: Pattern | null; loading: boolean; error: string | null }
vi.mock('@/hooks/usePattern', () => ({ usePattern: () => current }))
vi.mock('@/firebase/patternsRepo', () => ({ updateProgress: vi.fn(() => Promise.resolve()) }))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }

const base: Pattern = {
  ...createEmptyPattern(),
  id: 'p1',
  ownerId: 'u1',
  title: 'Kleiner Wal',
  createdAt: 1,
  updatedAt: 1,
  sections: [
    {
      id: 's1',
      title: 'Körper',
      rows: [
        { id: 'a', label: 'R1', instruction: '6 fM in Fadenring', stitchCount: 6 },
        { id: 'b', label: 'R2–4', instruction: '12 fM', stitchCount: 12, repeat: 3 },
      ],
    },
    { id: 's2', title: 'Flosse', rows: [{ id: 'c', label: 'R1', instruction: '8 fM' }] },
  ],
}

function renderPage(pattern: Pattern | null = base) {
  current = { pattern, loading: false, error: null }
  const router = createMemoryRouter(
    [{ path: '/pattern/:id/crochet', element: <CrochetModePage /> }],
    { initialEntries: ['/pattern/p1/crochet'] },
  )
  render(
    <AuthContext.Provider value={auth}>
      <RouterProvider router={router} />
    </AuthContext.Provider>,
  )
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const row = () => screen.getByRole('region', { name: 'Aktuelle Reihe' })

beforeEach(() => vi.clearAllMocks())

describe('Häkelmodus', () => {
  it('zeigt Abschnitt, aktuelle Reihe groß, Maschenzahl und die nächste Reihe', () => {
    renderPage()
    expect(row()).toHaveTextContent('Körper')
    expect(row()).toHaveTextContent('R1')
    expect(row()).toHaveTextContent('6 fM in Fadenring')
    expect(row()).toHaveTextContent('= 6 Maschen')
    expect(screen.getByText(/Danach:/)).toHaveTextContent('R2–4')
    expect(screen.getByText('Reihe 1 von 3')).toBeInTheDocument()
  })

  it('zählt Wiederholungen (2 von 3) und wechselt erst danach die Reihe, speichert entprellt', async () => {
    renderPage()
    click('Fertig / Weiter') // R1 → R2–4
    expect(row()).toHaveTextContent('Wiederholung 1 von 3')
    click('Fertig / Weiter')
    expect(row()).toHaveTextContent('Wiederholung 2 von 3')
    click('Fertig / Weiter')
    expect(row()).toHaveTextContent('Wiederholung 3 von 3')
    click('Fertig / Weiter') // R2–4 fertig → Flosse
    expect(row()).toHaveTextContent('Flosse')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '80')
    await waitFor(() => expect(updateProgress).toHaveBeenCalledOnce())
    expect(updateProgress).toHaveBeenCalledWith(
      'u1',
      'p1',
      expect.objectContaining({ rowId: 'c', status: 'in_arbeit', doneRowIds: ['a', 'b'] }),
    )
  })

  it('„Zurück“ macht einen Schritt rückgängig, „Rückgängig“ stellt den vorigen Stand wieder her', () => {
    renderPage()
    click('Fertig / Weiter')
    click('Fertig / Weiter')
    expect(row()).toHaveTextContent('Wiederholung 2 von 3')
    click('Zurück')
    expect(row()).toHaveTextContent('Wiederholung 1 von 3')
    click('Rückgängig') // zurück auf den Stand vor „Zurück“
    expect(row()).toHaveTextContent('Wiederholung 2 von 3')
    click('Rückgängig')
    click('Rückgängig')
    expect(row()).toHaveTextContent('R1')
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeDisabled()
  })

  it('zeigt am Ende eine Glückwunsch-Meldung und sperrt „Weiter“', () => {
    renderPage()
    for (let i = 0; i < 5; i++) click('Fertig / Weiter')
    expect(screen.getByText(/Geschafft/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fertig / Weiter' })).toBeDisabled()
    click('Zurück')
    expect(screen.queryByText(/Geschafft/)).not.toBeInTheDocument()
  })

  it('freier Zähler: plus, minus, zurücksetzen – und nicht Teil von „Rückgängig“', () => {
    renderPage()
    const value = () => screen.getByLabelText('Zählerstand')
    expect(screen.getByRole('button', { name: 'Zähler minus eins' })).toBeDisabled()
    click('Zähler plus eins')
    click('Zähler plus eins')
    click('Zähler plus eins')
    click('Zähler minus eins')
    expect(value()).toHaveTextContent('2')
    click('Fertig / Weiter')
    click('Rückgängig')
    expect(value()).toHaveTextContent('2')
    expect(row()).toHaveTextContent('R1')
    click('Zähler zurücksetzen')
    expect(value()).toHaveTextContent('0')
  })

  it('„Zurücksetzen“ fragt nach, setzt dann alles zurück und lässt sich rückgängig machen', () => {
    renderPage()
    click('Fertig / Weiter')
    click('Zurücksetzen')
    click('Abbrechen')
    expect(row()).toHaveTextContent('Wiederholung 1 von 3')
    click('Zurücksetzen')
    click('Ja, zurücksetzen')
    expect(row()).toHaveTextContent('R1')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('Rückgängig')
    expect(row()).toHaveTextContent('Wiederholung 1 von 3')
  })

  it('übernimmt den gespeicherten Stand beim Öffnen', () => {
    renderPage({
      ...base,
      progress: {
        ...emptyProgress(),
        rowId: 'b',
        sectionId: 's1',
        repeatDone: 1,
        doneRowIds: ['a'],
        freeCounter: 7,
        status: 'in_arbeit',
      },
    })
    expect(row()).toHaveTextContent('Wiederholung 2 von 3')
    expect(screen.getByLabelText('Zählerstand')).toHaveTextContent('7')
  })

  it('Anleitung ohne Reihen und unbekannte ID', () => {
    renderPage({ ...base, sections: [] })
    expect(screen.getByText(/noch keine Reihen/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Im Editor bearbeiten' })).toHaveAttribute(
      'href',
      '/pattern/p1/edit',
    )
  })
  it('Nicht gefunden', () => {
    renderPage(null)
    expect(screen.getByRole('heading', { name: 'Nicht gefunden' })).toBeInTheDocument()
  })
})

describe('Häkelmodus: Zurück', () => {
  it('ist auf der ersten Reihe deaktiviert und danach wieder aktiv', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Zurück' })).toBeDisabled()
    click('Fertig / Weiter')
    expect(screen.getByRole('button', { name: 'Zurück' })).toBeEnabled()
  })
})

describe('SectionView: Reihe antippen', () => {
  it('meldet die angetippte Reihe', () => {
    const onSelect = vi.fn()
    render(
      <SectionView section={base.sections[0]} progress={emptyProgress()} onSelectRow={onSelect} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Als aktuelle Reihe setzen:\s*R2–4/ }))
    expect(onSelect).toHaveBeenCalledWith('b')
  })
  it('ohne Handler gibt es keine Buttons (Vorschau)', () => {
    render(<SectionView section={base.sections[0]} progress={emptyProgress()} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
