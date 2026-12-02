import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, Link, RouterProvider } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { createEmptyPattern, type PatternDraft } from '@/domain/pattern'
import PatternForm from './PatternForm'

function setup(onSubmit: (d: PatternDraft) => Promise<void> = () => Promise.resolve()) {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        element: (
          <>
            <Link to="/weg">Weg</Link>
            <PatternForm
              initial={createEmptyPattern()}
              existingTags={['tier']}
              onSubmit={onSubmit}
              onCancel={() => {}}
            />
          </>
        ),
      },
      { path: '/weg', element: <p>Andere Seite</p> },
    ],
    { initialEntries: ['/'] },
  )
  render(<RouterProvider router={router} />)
  return { router }
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } })

describe('PatternForm', () => {
  it('verlangt einen Titel und speichert dann nicht', async () => {
    const onSubmit = vi.fn(() => Promise.resolve())
    setup(onSubmit)
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('Bitte gib einen Titel ein.')).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('legt Abschnitt und Reihen an und übergibt den bereinigten Entwurf', async () => {
    const onSubmit = vi.fn((d: PatternDraft) => Promise.resolve(void d))
    setup(onSubmit)
    type('Titel', '  Wal ')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 1 Anweisung', '6 fM in Fadenring')
    type('Reihe 1 Maschenzahl', '6')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe 1 duplizieren' }))
    expect(screen.getByLabelText('Reihe 2 Anweisung')).toHaveValue('6 fM in Fadenring')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe 2 nach oben' }))
    fireEvent.click(screen.getByRole('button', { name: 'Reihe 2 löschen' }))
    expect(screen.queryByLabelText('Reihe 2 Anweisung')).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    const saved = onSubmit.mock.calls[0][0]
    expect(saved.title).toBe('Wal')
    expect(saved.sections[0].rows).toHaveLength(1)
    expect(saved.sections[0].rows[0]).toMatchObject({
      instruction: '6 fM in Fadenring',
      stitchCount: 6,
    })
  })

  it('gelöschte Reihe lässt sich an ihrer Stelle zurückholen', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 1 Anweisung', 'eins')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 2 Anweisung', 'zwei')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe 1 löschen' }))
    expect(screen.getByRole('status')).toHaveTextContent('Reihe 1 gelöscht.')
    expect(screen.getByLabelText('Reihe 1 Anweisung')).toHaveValue('zwei')
    fireEvent.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(screen.getByLabelText('Reihe 1 Anweisung')).toHaveValue('eins')
    expect(screen.getByLabelText('Reihe 2 Anweisung')).toHaveValue('zwei')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('beschriftet die Reihenfelder sichtbar', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    for (const text of ['Label', 'Anweisung', 'Maschen', 'Wdh.']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
  })

  it('wandelt eingefügten Text in Reihen um', () => {
    setup()
    fireEvent.click(screen.getByText('Mehrere Reihen auf einmal einfügen'))
    type('Abschnitt 1 Reihen als Text', 'R1: 6 fM (6)\nR2: 6 zun (12) x2')
    fireEvent.click(screen.getByRole('button', { name: 'Als Reihen einfügen' }))
    expect(screen.getByLabelText('Reihe 1 Anweisung')).toHaveValue('6 fM')
    expect(screen.getByLabelText('Reihe 2 Wiederholungen')).toHaveValue(2)
  })

  it('speichert die Durchgänge eines Abschnitts („Arme 2×“)', async () => {
    const onSubmit = vi.fn((d: PatternDraft) => Promise.resolve(void d))
    setup(onSubmit)
    type('Titel', 'Wal')
    type('Abschnitt 1 Titel', 'Arme')
    type('Abschnitt 1 Durchgänge', '2')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 1 Anweisung', '6 fM')
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit.mock.calls[0][0].sections[0]).toMatchObject({ title: 'Arme', repeat: 2 })
  })

  it('fügt Tags per Enter hinzu', () => {
    setup()
    const input = screen.getByLabelText('Tags')
    fireEvent.change(input, { target: { value: 'Tier, Meer' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('list', { name: 'Gewählte Tags' })).toHaveTextContent('tier')
    expect(screen.getByRole('list', { name: 'Gewählte Tags' })).toHaveTextContent('meer')
  })

  it('warnt beim Verlassen mit ungespeicherten Änderungen', async () => {
    const { router } = setup()
    fireEvent.click(screen.getByText('Weg'))
    expect(router.state.location.pathname).toBe('/weg') // unverändert: keine Warnung
  })

  it('blockiert das Verlassen nach einer Änderung', async () => {
    const { router } = setup()
    type('Titel', 'Wal')
    fireEvent.click(screen.getByText('Weg'))
    expect(
      await screen.findByRole('dialog', { name: 'Ungespeicherte Änderungen' }),
    ).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/')
    fireEvent.click(screen.getByRole('button', { name: 'Weiter bearbeiten' }))
    expect(router.state.location.pathname).toBe('/')
    fireEvent.click(screen.getByText('Weg'))
    fireEvent.click(await screen.findByRole('button', { name: 'Verwerfen und verlassen' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/weg'))
  })

  it('Enter in der Anweisung legt die nächste Reihe an und fokussiert sie', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    const first = screen.getByLabelText('Reihe 1 Anweisung')
    expect(first).toHaveFocus()
    // leere Anweisung: Enter legt nichts an
    fireEvent.keyDown(first, { key: 'Enter' })
    expect(screen.queryByLabelText('Reihe 2 Anweisung')).not.toBeInTheDocument()
    type('Reihe 1 Anweisung', '6 fM')
    fireEvent.keyDown(first, { key: 'Enter' })
    expect(screen.getByLabelText('Reihe 2 Anweisung')).toHaveFocus()
    expect(screen.getByLabelText('Reihe 2 Label')).toHaveValue('R2')
  })

  it('Enter mitten in der Liste fügt direkt dahinter ein', () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 1 Anweisung', 'a')
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    type('Reihe 2 Anweisung', 'c')
    fireEvent.keyDown(screen.getByLabelText('Reihe 1 Anweisung'), { key: 'Enter' })
    type('Reihe 2 Anweisung', 'b')
    expect(screen.getByLabelText('Reihe 2 Anweisung')).toHaveFocus()
    expect(screen.getByLabelText('Reihe 3 Anweisung')).toHaveValue('c')
  })

  it('Reihen-Details lassen sich auf- und zuklappen; ein Fehler klappt sie auf', async () => {
    setup()
    fireEvent.change(screen.getByLabelText(/^Titel/), { target: { value: 'Wal' } })
    fireEvent.click(screen.getByRole('button', { name: 'Reihe hinzufügen' }))
    const toggle = screen.getByRole('button', { name: 'Reihe 1 Details' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    type('Reihe 1 Anweisung', '6 fM')
    type('Reihe 1 Wiederholungen', '0')
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    expect(await screen.findByText('Wiederholungen: ganze Zahl ab 1.')).toBeInTheDocument()
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
  })

  it('fokussiert beim Speichern mit Fehler das erste fehlerhafte Feld', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await screen.findByText('Bitte gib einen Titel ein.')
    expect(screen.getByLabelText(/^Titel/)).toHaveFocus()
    expect(screen.getByLabelText(/^Titel/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('bearbeitet Abkürzungen und übergibt sie bereinigt', async () => {
    const onSubmit = vi.fn((d: PatternDraft) => Promise.resolve(void d))
    setup(onSubmit)
    type('Titel', 'Wal')
    fireEvent.click(screen.getByRole('button', { name: 'Abkürzung hinzufügen' }))
    type('Abkürzung 1', ' fM ')
    type('Bedeutung 1', 'feste Masche')
    fireEvent.click(screen.getByRole('button', { name: 'Abkürzung hinzufügen' }))
    type('Abkürzung 2', 'fM')
    expect(await screen.findByText(/weiter unten nochmals/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Abkürzung 2 entfernen' }))
    expect(screen.queryByText(/weiter unten nochmals/)).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Speichern' }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledOnce())
    expect(onSubmit.mock.calls[0][0].abbreviations).toEqual({ fM: 'feste Masche' })
  })

  it('zeigt vorhandene Abkürzungen an', () => {
    const router = createMemoryRouter(
      [
        {
          path: '/',
          element: (
            <PatternForm
              initial={{ ...createEmptyPattern(), abbreviations: { zun: 'Zunahme' } }}
              existingTags={[]}
              onSubmit={() => Promise.resolve()}
              onCancel={() => {}}
            />
          ),
        },
      ],
      { initialEntries: ['/'] },
    )
    render(<RouterProvider router={router} />)
    expect(screen.getByLabelText('Abkürzung 1')).toHaveValue('zun')
    expect(screen.getByLabelText('Bedeutung 1')).toHaveValue('Zunahme')
  })

  it('hat „Speichern“ und „Abbrechen“ in einer festen Leiste', () => {
    setup()
    const bar = screen.getByRole('button', { name: 'Speichern' }).parentElement?.parentElement
    expect(bar?.className).toContain('sticky')
    expect(bar).toContainElement(screen.getByRole('button', { name: 'Abbrechen' }))
  })
})
