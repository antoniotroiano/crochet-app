import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { createEmptyPattern, emptyProgress, type Pattern } from '@/domain/pattern'
import PatternCard from './PatternCard'

function card(progress: Pattern['progress']) {
  const pattern: Pattern = {
    ...createEmptyPattern(),
    id: 'p1',
    ownerId: 'u1',
    title: 'Kleiner Wal',
    createdAt: 1,
    updatedAt: 1,
    progress,
  }
  render(
    <MemoryRouter>
      <ul>
        <PatternCard pattern={pattern} />
      </ul>
    </MemoryRouter>,
  )
}

describe('PatternCard: Status ohne Druck', () => {
  it('zeigt bei einer noch nicht gestarteten Anleitung weder Status noch Fortschrittsbalken', () => {
    card(emptyProgress())
    expect(screen.queryByText('Offen')).not.toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })

  it('zeigt unterwegs Status und Fortschrittsbalken', () => {
    card({ ...emptyProgress(), rowId: 'a', doneRowIds: [], status: 'in_arbeit' })
    expect(screen.getByText('In Arbeit')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toBeInTheDocument()
  })

  it('zeigt bei einer gehäkelten Anleitung die Durchgänge statt eines vollen Balkens', () => {
    card({ ...emptyProgress(), status: 'fertig', completedRuns: 3 })
    expect(screen.getByText('Gehäkelt')).toBeInTheDocument()
    expect(screen.getByText(/3× gehäkelt/)).toBeInTheDocument()
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument()
  })
})
