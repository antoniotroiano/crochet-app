import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import CounterPage from './CounterPage'

const stand = () => screen.getByLabelText('Zählerstand')

beforeEach(() => localStorage.clear())

describe('Freier Zähler', () => {
  it('zählt hoch und runter und geht nicht unter null', () => {
    render(<CounterPage />)
    expect(stand()).toHaveTextContent('0')
    expect(screen.getByRole('button', { name: 'Zähler minus eins' })).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Zähler plus eins' }))
    fireEvent.click(screen.getByRole('button', { name: 'Zähler plus eins' }))
    expect(stand()).toHaveTextContent('2')
    fireEvent.click(screen.getByRole('button', { name: 'Zähler minus eins' }))
    expect(stand()).toHaveTextContent('1')
  })

  it('merkt sich den Stand auf dem Gerät', () => {
    const first = render(<CounterPage />)
    fireEvent.click(screen.getByRole('button', { name: 'Zähler plus eins' }))
    first.unmount()
    render(<CounterPage />)
    expect(stand()).toHaveTextContent('1')
  })

  it('ignoriert einen kaputten gespeicherten Wert', () => {
    localStorage.setItem('maschenwerk.counter', 'abc')
    render(<CounterPage />)
    expect(stand()).toHaveTextContent('0')
  })

  it('setzt erst nach Bestätigung zurück', () => {
    localStorage.setItem('maschenwerk.counter', '7')
    render(<CounterPage />)
    fireEvent.click(screen.getByRole('button', { name: /Auf null zurücksetzen/ }))
    expect(stand()).toHaveTextContent('7')
    fireEvent.click(screen.getByRole('button', { name: 'Zurücksetzen' }))
    expect(stand()).toHaveTextContent('0')
  })
})
