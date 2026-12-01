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

  it('wandelt die Schnell-Eingabe in Reihen um', () => {
    setup()
    fireEvent.click(screen.getByText('Schnell-Eingabe'))
    type('Abschnitt 1 Schnell-Eingabe', 'R1: 6 fM (6)\nR2: 6 zun (12) x2')
    fireEvent.click(screen.getByRole('button', { name: 'Reihen übernehmen' }))
    expect(screen.getByLabelText('Reihe 1 Anweisung')).toHaveValue('6 fM')
    expect(screen.getByLabelText('Reihe 2 Wiederholungen')).toHaveValue(2)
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
})
