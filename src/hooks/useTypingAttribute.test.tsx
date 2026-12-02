import { render, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { useTypingAttribute } from './useTypingAttribute'

const typing = () => document.documentElement.hasAttribute('data-typing')

afterEach(() => {
  delete document.documentElement.dataset.typing
})

describe('useTypingAttribute', () => {
  it('markiert, solange ein Textfeld Fokus hat', () => {
    renderHook(() => useTypingAttribute())
    const { getByRole } = render(<input aria-label="Feld" />)
    getByRole('textbox').focus()
    expect(typing()).toBe(true)
    getByRole('textbox').blur()
    expect(typing()).toBe(false)
  })

  it('räumt auf, wenn das fokussierte Feld verschwindet (Seitenwechsel nach dem Anmelden)', async () => {
    renderHook(() => useTypingAttribute())
    const { getByRole, unmount } = render(<input aria-label="Passwort" />)
    getByRole('textbox').focus()
    expect(typing()).toBe(true)
    unmount() // kein focusout: so verhält sich der Browser beim Entfernen des Felds
    await waitFor(() => expect(typing()).toBe(false))
  })

  it('ignoriert Checkboxen', () => {
    renderHook(() => useTypingAttribute())
    const { getByRole } = render(<input type="checkbox" aria-label="Haken" />)
    getByRole('checkbox').focus()
    expect(typing()).toBe(false)
  })
})
