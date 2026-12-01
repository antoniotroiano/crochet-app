import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import ConfirmDialog from './ConfirmDialog'

function setup(open = true) {
  const onConfirm = vi.fn()
  const onCancel = vi.fn()
  render(
    <ConfirmDialog
      open={open}
      title="Löschen?"
      confirmLabel="Ja, löschen"
      onConfirm={onConfirm}
      onCancel={onCancel}
    >
      Wirklich?
    </ConfirmDialog>,
  )
  return { onConfirm, onCancel }
}

describe('ConfirmDialog', () => {
  it('rendert nichts, solange er geschlossen ist', () => {
    setup(false)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('zeigt Titel und Text, Fokus liegt auf „Abbrechen“', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Löschen?' })).toHaveTextContent('Wirklich?')
    expect(screen.getByRole('button', { name: 'Abbrechen' })).toHaveFocus()
  })

  it('bestätigt und bricht per Button ab', () => {
    const { onConfirm, onCancel } = setup()
    fireEvent.click(screen.getByRole('button', { name: 'Ja, löschen' }))
    expect(onConfirm).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole('button', { name: 'Abbrechen' }))
    expect(onCancel).toHaveBeenCalledOnce()
  })

  it('bricht mit Esc und Klick auf den Hintergrund ab', () => {
    const { onConfirm, onCancel } = setup()
    const dialog = screen.getByRole('dialog')
    fireEvent(dialog, new Event('cancel', { cancelable: true }))
    expect(onCancel).toHaveBeenCalledTimes(1)
    fireEvent.click(dialog)
    expect(onCancel).toHaveBeenCalledTimes(2)
    fireEvent.click(screen.getByText('Wirklich?')) // Klick auf Inhalt schließt nicht
    expect(onCancel).toHaveBeenCalledTimes(2)
    expect(onConfirm).not.toHaveBeenCalled()
  })
})
