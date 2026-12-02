import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import ToolsPage from './ToolsPage'

describe('Werkzeuge', () => {
  it('rechnet die Maschenprobe aus', () => {
    render(
      <MemoryRouter>
        <ToolsPage />
      </MemoryRouter>,
    )
    expect(screen.getByText('Trage alle vier Werte ein.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Maschen auf 10 cm'), { target: { value: '14' } })
    fireEvent.change(screen.getByLabelText('Reihen auf 10 cm'), { target: { value: '16' } })
    fireEvent.change(screen.getByLabelText('Gewünschte Breite (cm)'), { target: { value: '30' } })
    fireEvent.change(screen.getByLabelText('Gewünschte Höhe (cm)'), { target: { value: '25' } })
    expect(screen.getByText('42 Maschen breit, 40 Reihen hoch')).toBeInTheDocument()
  })

  it('zeigt die Nadelstärken-Tabelle und den Link zum Zähler', () => {
    render(
      <MemoryRouter>
        <ToolsPage />
      </MemoryRouter>,
    )
    expect(screen.getByRole('row', { name: /4,0 mm\s*G-6\s*8/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Freier Zähler/ })).toHaveAttribute('href', '/counter')
  })
})
