import { act, renderHook } from '@testing-library/react'
import type { User } from 'firebase/auth'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyPattern, emptyProgress, type Pattern, type Progress } from '@/domain/pattern'
import { updateProgress } from '@/firebase/patternsRepo'
import { AuthContext } from './useAuth'
import { useProgressSync } from './useProgressSync'

vi.mock('@/firebase/patternsRepo', () => ({ updateProgress: vi.fn(() => Promise.resolve()) }))

const auth = { user: { uid: 'u1' } as User, loading: false, error: null }
const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthContext.Provider value={auth}>{children}</AuthContext.Provider>
)
const pattern = (progress: Progress): Pattern => ({
  ...createEmptyPattern(),
  id: 'p1',
  ownerId: 'u1',
  title: 'Wal',
  createdAt: 1,
  updatedAt: 1,
  progress,
})
const at = (n: number): Progress => ({ ...emptyProgress(), freeCounter: n })

beforeEach(() => {
  vi.useFakeTimers()
  vi.clearAllMocks()
})
afterEach(() => vi.useRealTimers())

describe('useProgressSync', () => {
  it('wirkt sofort lokal und speichert entprellt nur den letzten Stand', async () => {
    const { result } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    act(() => result.current.setProgress(at(1)))
    act(() => result.current.setProgress(at(2)))
    expect(result.current.progress.freeCounter).toBe(2)
    expect(result.current.saving).toBe(true)
    await act(() => vi.advanceTimersByTimeAsync(299))
    expect(updateProgress).not.toHaveBeenCalled()
    await act(() => vi.advanceTimersByTimeAsync(1))
    expect(updateProgress).toHaveBeenCalledOnce()
    expect(updateProgress).toHaveBeenCalledWith('u1', 'p1', at(2))
    expect(result.current.saving).toBe(false)
  })

  it('übernimmt den Stand eines anderen Geräts, wenn nichts aussteht', () => {
    const { result, rerender } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    rerender({ p: pattern(at(5)) })
    expect(result.current.progress.freeCounter).toBe(5)
  })

  it('überschreibt eine ausstehende lokale Änderung nicht', async () => {
    const { result, rerender } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    act(() => result.current.setProgress(at(3)))
    rerender({ p: pattern(at(9)) })
    expect(result.current.progress.freeCounter).toBe(3)
    await act(() => vi.advanceTimersByTimeAsync(300))
    expect(updateProgress).toHaveBeenCalledWith('u1', 'p1', at(3))
  })

  it('speichert Ausstehendes sofort beim Verlassen der Seite', () => {
    const { result, unmount } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    act(() => result.current.setProgress(at(4)))
    unmount()
    expect(updateProgress).toHaveBeenCalledWith('u1', 'p1', at(4))
  })

  it('zeigt Fehler beim Speichern', async () => {
    vi.mocked(updateProgress).mockRejectedValueOnce(new Error('Keine Berechtigung.'))
    const { result } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    act(() => result.current.setProgress(at(1)))
    await act(() => vi.advanceTimersByTimeAsync(300))
    expect(result.current.error).toBe('Keine Berechtigung.')
  })
})
