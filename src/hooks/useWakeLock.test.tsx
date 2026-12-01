import { renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useWakeLock } from './useWakeLock'

afterEach(() => {
  Reflect.deleteProperty(navigator, 'wakeLock')
})

function mockWakeLock(request: () => Promise<{ release: () => Promise<void> }>) {
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true })
}

describe('useWakeLock', () => {
  it('fordert die Sperre an und gibt sie beim Verlassen frei', async () => {
    const release = vi.fn(() => Promise.resolve())
    const request = vi.fn(() => Promise.resolve({ release }))
    mockWakeLock(request)
    const { unmount } = renderHook(() => useWakeLock())
    await vi.waitFor(() => expect(request).toHaveBeenCalledWith('screen'))
    await Promise.resolve()
    unmount()
    expect(release).toHaveBeenCalledOnce()
  })
  it('ignoriert fehlende API und Ablehnung still', async () => {
    expect(() => renderHook(() => useWakeLock()).unmount()).not.toThrow()
    const request = vi.fn(() => Promise.reject(new Error('NotAllowedError')))
    mockWakeLock(request)
    const { unmount } = renderHook(() => useWakeLock())
    await vi.waitFor(() => expect(request).toHaveBeenCalled())
    expect(() => unmount()).not.toThrow()
  })
  it('tut nichts, wenn inaktiv', () => {
    const request = vi.fn()
    mockWakeLock(request as never)
    renderHook(() => useWakeLock(false))
    expect(request).not.toHaveBeenCalled()
  })
})
