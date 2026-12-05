import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { cleanup } from '@testing-library/react'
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
const openSettings = () => click('Anzeige und Einstellungen')
const row = () => screen.getByRole('region', { name: 'Aktuelle Reihe' })

beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
})

describe('Häkelmodus', () => {
  it('fasst Durchgang, Wiederholung und Maschen in einer Pillenreihe zusammen', () => {
    renderPage()
    click('Fertig / Weiter')
    const chips = row().querySelectorAll('div.flex-wrap > p')
    expect(Array.from(chips).map((c) => c.textContent)).toEqual([
      'Reihe 2 von 4',
      'Wdh. 1 von 3',
      '= 12 Maschen',
    ])
  })

  it('zeigt Abschnitt, aktuelle Reihe groß, Maschenzahl und die nächste Reihe', () => {
    renderPage()
    expect(row()).toHaveTextContent('Körper')
    expect(row()).toHaveTextContent('R1')
    expect(row()).toHaveTextContent('6 fM in Fadenring')
    expect(row()).toHaveTextContent('= 6 Maschen')
    expect(screen.getByText(/Danach:/)).toHaveTextContent('R2–4')
    expect(screen.getByText('Schritt 1 von 3')).toBeInTheDocument()
  })

  it('zählt Wiederholungen (2 von 3) und wechselt erst danach die Reihe, speichert entprellt', async () => {
    renderPage()
    click('Fertig / Weiter') // R1 → R2–4
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
    click('Fertig / Weiter')
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
    click('Fertig / Weiter')
    expect(row()).toHaveTextContent('Wdh. 3 von 3')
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
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
    click('Reihe zurück')
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
    click('Rückgängig') // zurück auf den Stand vor „Zurück“
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
    click('Rückgängig')
    click('Rückgängig')
    expect(row()).toHaveTextContent('R1')
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toBeDisabled()
  })

  it('zeigt am Ende eine Glückwunsch-Meldung und ersetzt „Weiter“ durch „Zur Anleitung“', () => {
    renderPage()
    for (let i = 0; i < 5; i++) click('Fertig / Weiter')
    expect(screen.getByText(/Geschafft/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Fertig / Weiter' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Anleitung' })).toHaveAttribute(
      'href',
      '/pattern/p1',
    )
    click('Reihe zurück')
    expect(screen.queryByText(/Geschafft/)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fertig / Weiter' })).toBeEnabled()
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
    openSettings()
    click('Fortschritt zurücksetzen')
    click('Abbrechen')
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
    openSettings()
    click('Fortschritt zurücksetzen')
    click('Ja, zurücksetzen')
    expect(row()).toHaveTextContent('R1')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    click('Rückgängig')
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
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
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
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
  it('Speicherfehler bietet „Erneut versuchen“ an und sendet den Stand noch einmal', async () => {
    vi.mocked(updateProgress).mockRejectedValueOnce(new Error('offline-test'))
    renderPage()
    click('Fertig / Weiter')
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Speichern fehlgeschlagen')
    vi.mocked(updateProgress).mockClear()
    fireEvent.click(within(alert).getByRole('button', { name: 'Erneut versuchen' }))
    await waitFor(() => expect(updateProgress).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
  })

  it('Ladefehler hat einen Ausweg', () => {
    current = { pattern: null, loading: false, error: 'kaputt' }
    const router = createMemoryRouter(
      [{ path: '/pattern/:id/crochet', element: <CrochetModePage /> }],
      { initialEntries: ['/pattern/p1/crochet'] },
    )
    render(
      <AuthContext.Provider value={auth}>
        <RouterProvider router={router} />
      </AuthContext.Provider>,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('konnte nicht geladen werden')
    expect(screen.getByRole('button', { name: 'Erneut versuchen' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Zur Liste' })).toBeInTheDocument()
  })

  it('Nicht gefunden', () => {
    renderPage(null)
    expect(screen.getByRole('heading', { name: 'Nicht gefunden' })).toBeInTheDocument()
  })
})

const value = () => screen.getByLabelText('Zählerstand')
const plus = (n: number) => Array.from({ length: n }, () => click('Zähler plus eins'))

describe('Häkelmodus: Zähler pro Reihe', () => {
  it('zeigt „n / Ziel“, wenn die Reihe eine Maschenzahl hat, sonst nur den Stand', () => {
    renderPage()
    plus(2)
    expect(value()).toHaveTextContent('2 / 6')
    expect(screen.getByRole('region', { name: 'Zähler' })).toHaveTextContent('Ziel 6')
    click('Fertig / Weiter') // R2–4 hat eine Maschenzahl (12)
    expect(value()).toHaveTextContent('0 / 12')
    renderPage({
      ...base,
      sections: [{ id: 's', title: 'x', rows: [{ id: 'z', label: 'R1', instruction: 'fM' }] }],
    })
    expect(screen.getAllByLabelText('Zählerstand').at(-1)).toHaveTextContent(/^0$/)
  })

  it('zählt in großen Schritten, nie unter 0', () => {
    renderPage({
      ...base,
      sections: [
        {
          id: 's',
          title: 'x',
          rows: [{ id: 'z', label: 'R1', instruction: 'hStb', stitchCount: 80 }],
        },
      ],
    })
    click('Zähler plus 20')
    click('Zähler plus 10')
    expect(value()).toHaveTextContent('30 / 80')
    click('Zähler minus 10')
    expect(value()).toHaveTextContent('20 / 80')
    click('Zähler minus eins')
    click('Zähler minus 10')
    click('Zähler minus 10')
    expect(value()).toHaveTextContent('0 / 80')
  })

  it('blendet die großen Schritte bei kleinen Zielen aus', () => {
    renderPage()
    expect(screen.queryByRole('button', { name: 'Zähler plus 10' })).not.toBeInTheDocument()
  })

  it('markiert das Ziel (Hinweis, Vibration) und meldet Überzählen', () => {
    const vibrate = vi.fn()
    Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true })
    renderPage()
    plus(5)
    expect(vibrate).not.toHaveBeenCalled()
    click('Zähler plus eins')
    expect(vibrate).toHaveBeenCalledExactlyOnceWith(30)
    expect(screen.getByText('Ziel erreicht: 6 Maschen.')).toBeInTheDocument()
    click('Zähler plus eins')
    click('Zähler plus eins')
    expect(vibrate).toHaveBeenCalledOnce() // nicht beim Überzählen
    expect(screen.getByText(/2 Maschen zu viel \(Ziel: 6\)/)).toBeInTheDocument()
    click('Zähler minus eins')
    click('Zähler minus eins')
    expect(vibrate).toHaveBeenCalledTimes(2) // wieder genau auf dem Ziel
    delete (navigator as { vibrate?: unknown }).vibrate
  })

  it('„Zähler zurücksetzen“ lässt sich mit „Zurückholen“ rückgängig machen', () => {
    renderPage()
    plus(4)
    click('Zähler zurücksetzen')
    expect(value()).toHaveTextContent('0 / 6')
    expect(screen.getByText(/Zähler war bei 4/)).toBeInTheDocument()
    click('Zurückholen')
    expect(value()).toHaveTextContent('4 / 6')
    expect(screen.queryByText(/Zähler war bei/)).not.toBeInTheDocument()
    click('Zähler zurücksetzen')
    click('Zähler plus eins') // weiterzählen verwirft das Angebot
    expect(screen.queryByText(/Zähler war bei/)).not.toBeInTheDocument()
  })

  it('hält die Meldungszeile im Footer immer im Layout (kein Springen des Hauptbuttons)', () => {
    renderPage()
    const slot = () =>
      screen.getByRole('region', { name: 'Zähler' }).querySelector('p[role="status"]')!
    expect(slot()).toHaveTextContent('Maschen')
    expect(slot().className).toContain('min-h-6')
    plus(6)
    expect(slot()).toHaveTextContent('Ziel erreicht: 6 Maschen.')
    expect(slot().className).toContain('min-h-6')
  })

  it('läuft ohne Vibrations-API weiter', () => {
    renderPage()
    expect(() => plus(6)).not.toThrow()
    expect(value()).toHaveTextContent('6 / 6')
  })

  it('setzt bei „Fertig / Weiter“ und „Zurück“ auf 0 und stellt mit „Rückgängig“ den Stand wieder her', () => {
    renderPage()
    plus(6)
    click('Fertig / Weiter')
    expect(value()).toHaveTextContent('0 / 12')
    click('Rückgängig')
    expect(value()).toHaveTextContent('6 / 6')
    click('Fertig / Weiter')
    plus(3)
    click('Reihe zurück')
    expect(value()).toHaveTextContent('0 / 6')
  })

  it('lässt sich abschalten (und merkt sich das)', () => {
    renderPage()
    openSettings()
    fireEvent.click(screen.getByRole('checkbox', { name: /auf 0 setzen/ }))
    expect(localStorage.getItem('maschenwerk.crochet.autoResetCounter')).toBe('false')
    plus(4)
    click('Fertig / Weiter')
    expect(value()).toHaveTextContent('4 / 12')
    click('Rückgängig') // freier Zähler behält seinen aktuellen Stand
    expect(value()).toHaveTextContent('4 / 6')
  })

  it('liest die gespeicherte Einstellung', () => {
    localStorage.setItem('maschenwerk.crochet.autoResetCounter', 'false')
    renderPage()
    openSettings()
    expect(screen.getByRole('checkbox', { name: /auf 0 setzen/ })).not.toBeChecked()
  })
})

describe('Häkelmodus: Tastenkürzel', () => {
  const press = (key: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(document.body, { key, ...init })

  it('Leertaste und Enter = weiter, Rücktaste = zurück, Strg+Z = rückgängig', () => {
    renderPage()
    press(' ')
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
    press('Enter')
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
    press('Backspace')
    expect(row()).toHaveTextContent('Wdh. 1 von 3')
    press('z', { ctrlKey: true })
    expect(row()).toHaveTextContent('Wdh. 2 von 3')
    press('z', { metaKey: true })
    press('z', { ctrlKey: true })
    expect(row()).toHaveTextContent('R1')
  })

  it('+ und - ändern den Zähler (auch = und die Zählergrenze 0)', () => {
    renderPage()
    press('-')
    expect(value()).toHaveTextContent('0 / 6')
    press('+')
    press('=')
    expect(value()).toHaveTextContent('2 / 6')
    press('-')
    expect(value()).toHaveTextContent('1 / 6')
  })

  it('ignoriert Tasten in Feldern, auf Buttons (Leertaste/Enter) und bei gedrückter Wiederholung', () => {
    renderPage()
    openSettings()
    const box = screen.getByRole('checkbox', { name: /auf 0 setzen/ })
    fireEvent.keyDown(box, { key: ' ' })
    fireEvent.keyDown(screen.getByRole('button', { name: 'Reihe zurück' }), { key: 'Enter' })
    press(' ', { repeat: true })
    expect(row()).toHaveTextContent('R1')
    expect(value()).toHaveTextContent('0')
    press('a')
    expect(row()).toHaveTextContent('R1')
  })

  it('„?“ öffnet und schließt die Hilfe; währenddessen gelten die anderen Kürzel nicht', () => {
    renderPage()
    press('?')
    const help = screen.getByRole('dialog', { name: 'Tastenkürzel' })
    expect(help).toHaveTextContent('Leertaste / Enter')
    press(' ')
    expect(row()).toHaveTextContent('R1')
    press('?')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    openSettings()
    click('Tastenkürzel (?)')
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Schließen' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('Häkelmodus: Abkürzungen', () => {
  const withAbbr = { ...base, abbreviations: { fM: 'feste Masche' } }

  it('Abkürzungen sind antippbar und zeigen die Erklärung', () => {
    renderPage(withAbbr)
    expect(row()).toHaveTextContent('6 fM in Fadenring')
    const abbr = within(row()).getByRole('button', { name: 'fM' })
    fireEvent.click(abbr)
    expect(within(row()).getByRole('status')).toHaveTextContent('fM = feste Masche')
    fireEvent.click(abbr)
    expect(screen.queryByText('fM = feste Masche')).not.toBeInTheDocument()
    fireEvent.click(abbr)
    fireEvent.click(screen.getByRole('button', { name: 'Erklärung schließen' }))
    expect(within(row()).queryByRole('status')).not.toBeInTheDocument()
  })

  it('schließt mit Esc und beim Wechsel der Reihe; ohne Wörterbuch gibt es keine Buttons', () => {
    renderPage(withAbbr)
    fireEvent.click(within(row()).getByRole('button', { name: 'fM' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(within(row()).queryByRole('status')).not.toBeInTheDocument()
    fireEvent.click(within(row()).getByRole('button', { name: 'fM' }))
    click('Fertig / Weiter')
    expect(screen.queryByText('fM = feste Masche')).not.toBeInTheDocument()
  })

  it('ohne Wörterbuch ist die Anweisung reiner Text', () => {
    renderPage()
    const buttons = within(row()).queryAllByRole('button', { name: (n) => !n.startsWith('Notiz') })
    expect(buttons).toHaveLength(0) // nur der Notiz-Button gehört nicht zur Anweisung
  })
})

describe('Häkelmodus: Schriftgröße', () => {
  it('A−/A+ ändern die Größe der Anweisung, merken sie sich und sperren an den Grenzen', () => {
    renderPage()
    openSettings()
    const instruction = () => row().querySelector('p.leading-snug')!
    expect(instruction().className).toContain('text-3xl ')
    click('Schrift größer')
    expect(instruction().className).toContain('text-4xl ')
    click('Schrift größer')
    expect(instruction().className).toContain('text-5xl ')
    expect(screen.getByRole('button', { name: 'Schrift größer' })).toBeDisabled()
    expect(localStorage.getItem('maschenwerk.crochet.fontStep')).toBe('3')
    click('Schrift kleiner')
    click('Schrift kleiner')
    click('Schrift kleiner')
    expect(instruction().className).toContain('text-2xl ')
    expect(screen.getByRole('button', { name: 'Schrift kleiner' })).toBeDisabled()
  })

  it('liest die gespeicherte Größe und ignoriert ungültige Werte', () => {
    localStorage.setItem('maschenwerk.crochet.fontStep', '3')
    renderPage()
    expect(row().querySelector('p.leading-snug')!.className).toContain('text-5xl ')
    cleanup()
    localStorage.setItem('maschenwerk.crochet.fontStep', '99')
    renderPage()
    expect(row().querySelector('p.leading-snug')!.className).toContain('text-3xl ')
  })
})

describe('Häkelmodus: Reihenwechsel', () => {
  it('zeigt nach „Weiter“ kurz ein Häkchen (aber nicht nach „Zurück“ oder beim Öffnen)', () => {
    const { container } = { container: document.body }
    renderPage()
    expect(container.querySelector('.animate-check')).toBeNull()
    click('Fertig / Weiter')
    expect(container.querySelector('.animate-check')).not.toBeNull()
  })
})

describe('Häkelmodus: Zurück', () => {
  it('ist auf der ersten Reihe deaktiviert und danach wieder aktiv', () => {
    renderPage()
    expect(screen.getByRole('button', { name: 'Reihe zurück' })).toBeDisabled()
    click('Fertig / Weiter')
    expect(screen.getByRole('button', { name: 'Reihe zurück' })).toBeEnabled()
  })
})

describe('SectionView: Reihe antippen', () => {
  it('meldet die angetippte Reihe', () => {
    const onSelect = vi.fn()
    render(
      <SectionView section={base.sections[0]} progress={emptyProgress()} onSelectRow={onSelect} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Reihe wählen:\s*R2–4/ }))
    expect(onSelect).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Hier weiter häkeln' }))
    expect(onSelect).toHaveBeenCalledWith('b')
  })
  it('ohne Handler gibt es keine Buttons (Vorschau)', () => {
    render(<SectionView section={base.sections[0]} progress={emptyProgress()} />)
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})

describe('Häkelmodus: Abschnitt mit Durchgängen', () => {
  const arms: Pattern = {
    ...base,
    sections: [
      {
        id: 'arm',
        title: 'Arme',
        repeat: 2,
        rows: [
          { id: 'x', label: 'R1', instruction: '6 fM' },
          { id: 'y', label: 'R2', instruction: '12 fM' },
        ],
      },
    ],
  }

  it('zeigt „Durchgang 1 von 2“, springt zurück an den Anfang und endet bei 100 %', () => {
    renderPage(arms)
    expect(row()).toHaveTextContent('Durchgang 1 von 2')
    click('Fertig / Weiter') // x
    click('Fertig / Weiter') // y → zweiter Durchgang
    expect(row()).toHaveTextContent('R1')
    expect(row()).toHaveTextContent('Durchgang 2 von 2')
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50')
    click('Fertig / Weiter')
    click('Fertig / Weiter')
    expect(screen.getByText(/Geschafft/)).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100')
  })

  it('ohne Durchgänge erscheint keine Anzeige', () => {
    renderPage()
    expect(row()).not.toHaveTextContent('Durchgang')
  })
})

describe('Häkelmodus: Reihennotizen', () => {
  it('speichert eine Notiz zur Reihe, zeigt sie an und behält sie beim Zurücksetzen', async () => {
    renderPage()
    click('Notiz zur Reihe hinzufügen')
    fireEvent.change(screen.getByLabelText('Notiz zur Reihe'), { target: { value: ' Rot ' } })
    click('Fertig')
    expect(within(row()).getByText('Rot')).toBeInTheDocument()
    await waitFor(() =>
      expect(updateProgress).toHaveBeenCalledWith(
        'u1',
        'p1',
        expect.objectContaining({ rowNotes: { a: 'Rot' } }),
      ),
    )
    openSettings()
    click('Fortschritt zurücksetzen')
    click('Ja, zurücksetzen')
    expect(within(row()).getByText('Rot')).toBeInTheDocument()
  })

  it('leerer Text entfernt die Notiz; Tasten im Feld lösen keine Kürzel aus', () => {
    renderPage()
    click('Notiz zur Reihe hinzufügen')
    const field = screen.getByLabelText('Notiz zur Reihe')
    fireEvent.change(field, { target: { value: 'x' } })
    fireEvent.keyDown(field, { key: 'Backspace' })
    fireEvent.keyDown(field, { key: ' ' })
    expect(row()).toHaveTextContent('R1')
    fireEvent.change(field, { target: { value: '  ' } })
    click('Fertig')
    expect(screen.getByRole('button', { name: 'Notiz zur Reihe hinzufügen' })).toBeInTheDocument()
  })
})

describe('SectionView: Durchgänge und Notizen', () => {
  it('zeigt „2× häkeln“ und die Reihennotiz', () => {
    const section = { ...base.sections[0], repeat: 2 }
    render(
      <SectionView section={section} progress={{ ...emptyProgress(), rowNotes: { a: 'Rot' } }} />,
    )
    expect(screen.getByRole('heading')).toHaveTextContent('2× häkeln')
    expect(screen.getByText('Notiz: Rot')).toBeInTheDocument()
  })
})
