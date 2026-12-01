import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import AppRoutes from '@/routes'

describe('AppRoutes', () => {
  it('zeigt Kopfzeile und Startseite', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(screen.getByText('Maschenwerk')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Meine Anleitungen' })).toBeInTheDocument()
  })

  it('zeigt die Importseite', () => {
    render(
      <MemoryRouter initialEntries={['/import']}>
        <AppRoutes />
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Importieren' })).toBeInTheDocument()
  })
})
