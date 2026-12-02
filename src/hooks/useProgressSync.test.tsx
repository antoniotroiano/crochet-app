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

  describe('nach einem Speicherfehler (B5)', () => {
    const failOnce = () =>
      vi.mocked(updateProgress).mockRejectedValueOnce(new Error('Keine Berechtigung.'))

    it('behält den lokalen Stand und übernimmt keinen Snapshot, bis erfolgreich gesendet wurde', async () => {
      failOnce()
      const { result, rerender } = renderHook(({ p }) => useProgressSync(p), {
        wrapper,
        initialProps: { p: pattern(at(0)) },
      })
      act(() => result.current.setProgress(at(3)))
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(result.current.error).toBe('Keine Berechtigung.')
      expect(result.current.saving).toBe(true) // weiter ausstehend
      // Firestore rollt zurück und meldet den alten Stand
      rerender({ p: pattern(at(0)) })
      rerender({ p: { ...pattern(at(0)), progress: { ...at(0) } } })
      expect(result.current.progress.freeCounter).toBe(3)
    })

    it('sendet nach einem Fehler nicht von selbst erneut', async () => {
      failOnce()
      const { result } = renderHook(({ p }) => useProgressSync(p), {
        wrapper,
        initialProps: { p: pattern(at(0)) },
      })
      act(() => result.current.setProgress(at(3)))
      await act(() => vi.advanceTimersByTimeAsync(300))
      await act(() => vi.advanceTimersByTimeAsync(5000))
      expect(updateProgress).toHaveBeenCalledOnce()
    })

    it('„Erneut versuchen“ sendet den lokalen Stand; Erfolg beendet das Ausstehen', async () => {
      failOnce()
      const { result } = renderHook(({ p }) => useProgressSync(p), {
        wrapper,
        initialProps: { p: pattern(at(0)) },
      })
      act(() => result.current.setProgress(at(3)))
      await act(() => vi.advanceTimersByTimeAsync(300))
      await act(async () => result.current.retry())
      expect(updateProgress).toHaveBeenCalledTimes(2)
      expect(updateProgress).toHaveBeenLastCalledWith('u1', 'p1', at(3))
      expect(result.current.error).toBeNull()
      expect(result.current.saving).toBe(false)
    })

    it('die nächste lokale Änderung wird wieder entprellt gesendet', async () => {
      failOnce()
      const { result } = renderHook(({ p }) => useProgressSync(p), {
        wrapper,
        initialProps: { p: pattern(at(0)) },
      })
      act(() => result.current.setProgress(at(3)))
      await act(() => vi.advanceTimersByTimeAsync(300))
      act(() => result.current.setProgress(at(4)))
      await act(() => vi.advanceTimersByTimeAsync(300))
      expect(updateProgress).toHaveBeenCalledTimes(2)
      expect(updateProgress).toHaveBeenLastCalledWith('u1', 'p1', at(4))
      expect(result.current.saving).toBe(false)
    })
  })

  it('sendet beim Ausblenden sofort und verwirft den entprellten Timer (kein Doppelsenden)', async () => {
    let release = () => {}
    vi.mocked(updateProgress).mockImplementationOnce(
      () => new Promise<void>((resolve) => (release = resolve)),
    )
    const { result } = renderHook(({ p }) => useProgressSync(p), {
      wrapper,
      initialProps: { p: pattern(at(0)) },
    })
    act(() => result.current.setProgress(at(2)))
    await act(async () => {
      window.dispatchEvent(new Event('pagehide'))
    })
    await act(() => vi.advanceTimersByTimeAsync(1000)) // Senden läuft noch (Antwort steht aus)
    expect(updateProgress).toHaveBeenCalledOnce()
    await act(async () => release())
  })
})
