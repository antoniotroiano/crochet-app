import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useStoredState } from './useStoredState'

const parseInt10 = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : undefined)

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('useStoredState', () => {
  it('liefert ohne gespeicherten Wert den Startwert', () => {
    const { result } = renderHook(() => useStoredState('k', 1, parseInt10))
    expect(result.current[0]).toBe(1)
  })

  it('liest einen gespeicherten Wert und speichert Änderungen', () => {
    localStorage.setItem('k', '3')
    const { result } = renderHook(() => useStoredState('k', 1, parseInt10))
    expect(result.current[0]).toBe(3)
    act(() => result.current[1](2))
    expect(result.current[0]).toBe(2)
    expect(localStorage.getItem('k')).toBe('2')
  })

  it('ignoriert ungültige gespeicherte Werte', () => {
    localStorage.setItem('k', 'kaputt')
    const { result } = renderHook(() => useStoredState('k', 1, parseInt10))
    expect(result.current[0]).toBe(1)
  })

  it('funktioniert weiter, wenn der Speicher nicht benutzbar ist', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('gesperrt')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('voll')
    })
    const { result } = renderHook(() => useStoredState('k', 1, parseInt10))
    expect(result.current[0]).toBe(1)
    act(() => result.current[1](5))
    expect(result.current[0]).toBe(5)
  })
})
