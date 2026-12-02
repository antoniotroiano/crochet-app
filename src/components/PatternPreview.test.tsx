import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import jacke from '../../docs/camel-stitch-jacke-v2.json?raw'
import { emptyProgress, type PatternDraft } from '@/domain/pattern'
import { counterSections } from '@/domain/structure'
import { importJson } from '@/io/importJson'
import PatternPreview from './PatternPreview'
import SectionView from './SectionView'

function draft(): PatternDraft {
  const r = importJson(jacke)
  if (!r.ok) throw new Error('Import fehlgeschlagen')
  return r.value
}

describe('Anzeige Version 2 (Camel-Stitch-Jacke)', () => {
  it('zeigt Maschenprobe, Garnmenge, Maßtabelle, Abschnittsmaße und Links', () => {
    render(<PatternPreview draft={draft()} />)
    const gauge = screen.getByRole('region', { name: 'Maschenprobe' })
    expect(gauge).toHaveTextContent('10 M×9 R')
    expect(gauge).toHaveTextContent('auf 10 × 10 cm')
    expect(gauge).toHaveTextContent('Camel Stitch · Nadel 8 mm')
    expect(screen.getByRole('region', { name: 'Garnmenge' })).toHaveTextContent('1.100 g')
    const table = within(screen.getByRole('region', { name: 'Maße' })).getByRole('table')
    expect(within(table).getByRole('row', { name: /Brustumfang/ })).toHaveTextContent(
      'Brustumfang103 cm122 cm',
    )
    expect(screen.getAllByText('60 × 58 cm (Länge × Breite)')).toHaveLength(1)
    expect(screen.getByText(/Quer gehäkelt: Die Kette ist die Länge/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Malabrigo Chunky/ })).toHaveAttribute(
      'rel',
      'noopener noreferrer',
    )
  })

  it('zeigt Schritte als Hinweis, Runden markiert und Gruppen mit „6×“', () => {
    render(<PatternPreview draft={draft()} />)
    const kragen = screen.getByRole('heading', { name: 'Schalkragen' }).closest('section')!
    expect(within(kragen).getAllByText('6×')).toHaveLength(2)
    expect(within(kragen).getByText('R28–57')).toBeInTheDocument()
    expect(within(kragen).getByText('+1 M')).toBeInTheDocument()
    expect(within(kragen).getByText('−1 M')).toBeInTheDocument()
    expect(within(kragen).getAllByText(/Arbeitsschritt:/)).toHaveLength(2)
    const buendchen = screen.getByRole('heading', { name: /Ärmelbündchen/ }).closest('section')!
    expect(within(buendchen).getAllByText('Runde')).toHaveLength(3)
  })

  it('Gruppe antippen: Einzelreihe wählen und „Hier weiter“ setzt sie', () => {
    const d = draft()
    const kragen = d.sections[6]
    const onSelect = vi.fn()
    render(<SectionView section={kragen} progress={emptyProgress()} onSelectRow={onSelect} />)
    fireEvent.click(screen.getByRole('button', { name: /Reihe wählen:\s*R28–57/ }))
    const r32 = counterSections(d)[6].rows.find((r) => r.label === 'R32')!
    fireEvent.change(screen.getByLabelText('Ab welcher Reihe?'), { target: { value: r32.id } })
    expect(screen.getByRole('option', { name: /R32 · 9 M/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Hier weiter häkeln/ }))
    expect(onSelect).toHaveBeenCalledWith(r32.id)
  })
})
