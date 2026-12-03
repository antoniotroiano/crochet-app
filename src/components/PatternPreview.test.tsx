import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { emptyProgress, type PatternDraft } from '@/domain/pattern'
import { counterSections } from '@/domain/structure'
import testteilJson from '@/io/__fixtures__/testteil-v2.json?raw'
import { importJson } from '@/io/importJson'
import PatternPreview from './PatternPreview'
import SectionView from './SectionView'

function draft(): PatternDraft {
  const r = importJson(testteilJson)
  if (!r.ok) throw new Error('Import fehlgeschlagen')
  return r.value
}

describe('Anzeige Version 2 (vollständige Anleitung)', () => {
  it('zeigt Maschenprobe, Garnmenge, Maßtabelle, Abschnittsmaße und Links', () => {
    render(<PatternPreview draft={draft()} />)
    const gauge = screen.getByRole('region', { name: 'Maschenprobe' })
    expect(gauge).toHaveTextContent('14 M×11 R')
    expect(gauge).toHaveTextContent('auf 10 × 10 cm')
    expect(gauge).toHaveTextContent('Teststich · Nadel 5 mm')
    expect(screen.getByRole('region', { name: 'Garnmenge' })).toHaveTextContent('1.200 g')
    const table = within(screen.getByRole('region', { name: 'Maße' })).getByRole('table')
    expect(within(table).getByRole('row', { name: /Umfang/ })).toHaveTextContent(
      'Umfang90 cm100 cm',
    )
    expect(screen.getAllByText('30 × 20 cm (Länge × Breite)')).toHaveLength(1)
    expect(screen.getByText(/Testbeschreibung zum Grundteil/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Testgarn – Garndaten/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    )
  })

  it('zeigt Schritte als Hinweis, Runden markiert und Gruppen mit „4×“', () => {
    render(<PatternPreview draft={draft()} />)
    const blende = screen.getByRole('heading', { name: 'Blende' }).closest('section')!
    expect(within(blende).getAllByText('4×')).toHaveLength(2)
    expect(within(blende).getByText('R6–17')).toBeInTheDocument()
    expect(within(blende).getByText('+1 M')).toBeInTheDocument()
    expect(within(blende).getByText('−1 M')).toBeInTheDocument()
    expect(within(blende).getAllByText(/Arbeitsschritt:/)).toHaveLength(2)
    const bund = screen.getByRole('heading', { name: /Bündchen/ }).closest('section')!
    expect(within(bund).getAllByText('Runde')).toHaveLength(3)
  })

  it('Gruppe antippen: Einzelreihe wählen und „Hier weiter“ setzt sie', () => {
    const d = draft()
    const blende = d.sections[2]
    const onSelect = vi.fn()
    render(<SectionView section={blende} progress={emptyProgress()} onSelectRow={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /Reihe wählen:\s*R6–17/ }))
    const r11 = counterSections(d)[2].rows.find((r) => r.label === 'R11')!
    fireEvent.change(screen.getByLabelText('Ab welcher Reihe?'), { target: { value: r11.id } })
    expect(screen.getByRole('option', { name: /R11 · 8 M/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Hier weiter häkeln/ }))
    expect(onSelect).toHaveBeenCalledWith(r11.id)
  })
})
