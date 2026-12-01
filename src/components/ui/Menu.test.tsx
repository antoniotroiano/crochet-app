import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import Menu from './Menu'

function setup() {
  const onSelect = vi.fn()
  render(
    <>
      <p>außen</p>
      <Menu
        label="Mehr"
        items={[
          { label: 'Eins', onSelect },
          { label: 'Zwei', onSelect: vi.fn(), tone: 'danger' },
        ]}
      />
    </>,
  )
  return { onSelect, trigger: () => screen.getByRole('button', { name: 'Mehr' }) }
}

describe('Menu', () => {
  it('öffnet per Klick, führt die Auswahl aus und schließt sich', () => {
    const { onSelect, trigger } = setup()
    expect(trigger()).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(trigger())
    expect(trigger()).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(screen.getByRole('menuitem', { name: 'Eins' }))
    expect(onSelect).toHaveBeenCalledOnce()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('schließt bei Klick außerhalb und mit Esc (Fokus zurück auf den Auslöser), nicht bei Klick im Menü', () => {
    const { trigger } = setup()
    fireEvent.click(trigger())
    fireEvent.pointerDown(screen.getByRole('menu'))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    fireEvent.pointerDown(screen.getByText('außen'))
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    fireEvent.click(trigger())
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
    expect(trigger()).toHaveFocus()
  })

  it('wandert mit den Pfeiltasten durch die Einträge', () => {
    const { trigger } = setup()
    fireEvent.click(trigger())
    const [eins, zwei] = screen.getAllByRole('menuitem')
    eins.focus()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
    expect(zwei).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' })
    expect(eins).toHaveFocus()
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowUp' })
    expect(zwei).toHaveFocus()
  })
})
