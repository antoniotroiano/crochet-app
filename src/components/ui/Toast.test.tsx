import { act, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import ErrorNotice from './ErrorNotice'
import Loading from './Loading'
import { ToastProvider } from './Toast'
import { useToast } from './toast-context'

function Trigger({ onAction = () => {} }: { onAction?: () => void }) {
  const toast = useToast()
  return (
    <>
      <button onClick={() => toast.error('Kaputt')}>fehler</button>
      <button onClick={() => toast.success('Gespeichert')}>erfolg</button>
      <button onClick={() => toast.info('Hinweis')}>info</button>
      <button
        onClick={() =>
          toast.show({
            message: 'Neue Version',
            duration: 0,
            action: { label: 'Neu laden', onClick: onAction },
          })
        }
      >
        aktion
      </button>
    </>
  )
}

const setup = (onAction?: () => void) =>
  render(
    <ToastProvider>
      <Trigger onAction={onAction} />
    </ToastProvider>,
  )

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('Toast', () => {
  it('Fehler sind role=alert, Erfolg und Hinweise role=status', () => {
    setup()
    fireEvent.click(screen.getByText('fehler'))
    fireEvent.click(screen.getByText('erfolg'))
    expect(screen.getByRole('alert')).toHaveTextContent('Kaputt')
    expect(screen.getByRole('status')).toHaveTextContent('Gespeichert')
  })

  it('verschwindet nach 4 s (Fehler nach 8 s)', () => {
    setup()
    fireEvent.click(screen.getByText('info'))
    fireEvent.click(screen.getByText('fehler'))
    act(() => void vi.advanceTimersByTime(4000))
    expect(screen.queryByText('Hinweis')).not.toBeInTheDocument()
    expect(screen.getByText('Kaputt')).toBeInTheDocument()
    act(() => void vi.advanceTimersByTime(4000))
    expect(screen.queryByText('Kaputt')).not.toBeInTheDocument()
  })

  it('lässt sich schließen und stapelt gleiche Meldungen nicht', () => {
    setup()
    fireEvent.click(screen.getByText('fehler'))
    fireEvent.click(screen.getByText('fehler'))
    expect(screen.getAllByText('Kaputt')).toHaveLength(1)
    fireEvent.click(screen.getByRole('button', { name: 'Meldung schließen' }))
    expect(screen.queryByText('Kaputt')).not.toBeInTheDocument()
  })

  it('Aktions-Meldung bleibt stehen, führt die Aktion aus und schließt sich', () => {
    const onAction = vi.fn()
    setup(onAction)
    fireEvent.click(screen.getByText('aktion'))
    act(() => void vi.advanceTimersByTime(60_000))
    fireEvent.click(screen.getByRole('button', { name: 'Neu laden' }))
    expect(onAction).toHaveBeenCalledOnce()
    expect(screen.queryByText('Neue Version')).not.toBeInTheDocument()
  })

  it('useToast ohne Provider wirft eine klare Meldung', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<Trigger />)).toThrow(/ToastProvider/)
  })
})

describe('Loading / ErrorNotice', () => {
  it('zeigen Text mit passender Rolle', () => {
    render(
      <>
        <Loading />
        <ErrorNotice>Das ging schief</ErrorNotice>
      </>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Lade …')
    expect(screen.getByRole('alert')).toHaveTextContent('Das ging schief')
  })
})
