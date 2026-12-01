import { renderHook, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PatternImage } from '@/domain/image'
import { fetchImageData } from '@/firebase/imagesRepo'
import { AuthContext } from './useAuth'
import { clearImageDataCache, useImageData } from './useImageData'

vi.mock('@/firebase/imagesRepo', () => ({ fetchImageData: vi.fn() }))

const image = (id: string, extra: Partial<PatternImage> = {}): PatternImage => ({
  id,
  thumb: `thumb-${id}`,
  width: 1,
  height: 1,
  createdAt: 1,
  ...extra,
})

const wrapper =
  (user: User | null) =>
  ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={{ user, loading: false, error: null }}>
      {children}
    </AuthContext.Provider>
  )
const signedIn = wrapper({ uid: 'u1' } as User)

beforeEach(() => {
  vi.clearAllMocks()
  clearImageDataCache()
  vi.mocked(fetchImageData).mockImplementation((_u, _p, id) => Promise.resolve(`main-${id}`))
})

describe('useImageData', () => {
  it('nimmt das Hauptbild alter Fotos direkt aus dem Dokument, ohne Abruf', () => {
    const { result } = renderHook(() => useImageData('p1', image('a', { data: 'inline-a' })), {
      wrapper: signedIn,
    })
    expect(result.current).toEqual({ data: 'inline-a', failed: false })
    expect(fetchImageData).not.toHaveBeenCalled()
  })

  it('lädt das Hauptbild nach (bis dahin null) und fragt genau einmal ab', async () => {
    const { result, rerender } = renderHook(() => useImageData('p1', image('a')), {
      wrapper: signedIn,
    })
    expect(result.current).toEqual({ data: null, failed: false })
    await waitFor(() => expect(result.current.data).toBe('main-a'))
    expect(fetchImageData).toHaveBeenCalledExactlyOnceWith('u1', 'p1', 'a')
    rerender() // neuer Snapshot mit neuem Objekt: kein weiterer Abruf
    expect(fetchImageData).toHaveBeenCalledOnce()
  })

  it('merkt sich geladene Bilder (Blättern, Zurückkehren)', async () => {
    const first = renderHook(() => useImageData('p1', image('a')), { wrapper: signedIn })
    await waitFor(() => expect(first.result.current.data).toBe('main-a'))
    first.unmount()
    const second = renderHook(() => useImageData('p1', image('a')), { wrapper: signedIn })
    await waitFor(() => expect(second.result.current.data).toBe('main-a'))
    expect(fetchImageData).toHaveBeenCalledOnce()
  })

  it('wechselt mit dem Foto', async () => {
    let current = image('a')
    const { result, rerender } = renderHook(() => useImageData('p1', current), {
      wrapper: signedIn,
    })
    await waitFor(() => expect(result.current.data).toBe('main-a'))
    current = image('b')
    rerender()
    expect(result.current.data).toBeNull() // nie das Bild des vorigen Fotos zeigen
    await waitFor(() => expect(result.current.data).toBe('main-b'))
  })

  it('meldet `failed`, wenn es kein Hauptbild gibt', async () => {
    vi.mocked(fetchImageData).mockResolvedValue(null)
    const { result } = renderHook(() => useImageData('p1', image('a')), { wrapper: signedIn })
    await waitFor(() => expect(result.current.failed).toBe(true))
    expect(result.current.data).toBeNull()
  })

  it('meldet `failed` bei einem Ladefehler und versucht es später erneut', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(fetchImageData).mockRejectedValueOnce(new Error('offline'))
    const first = renderHook(() => useImageData('p1', image('a')), { wrapper: signedIn })
    await waitFor(() => expect(first.result.current.failed).toBe(true))
    first.unmount()
    const second = renderHook(() => useImageData('p1', image('a')), { wrapper: signedIn })
    await waitFor(() => expect(second.result.current.data).toBe('main-a'))
  })

  it('tut ohne Anmeldung, Anleitung oder Foto nichts', () => {
    const anon = renderHook(() => useImageData('p1', image('a')), { wrapper: wrapper(null) })
    const noImage = renderHook(() => useImageData('p1', undefined), { wrapper: signedIn })
    expect(anon.result.current.data).toBeNull()
    expect(noImage.result.current.data).toBeNull()
    expect(fetchImageData).not.toHaveBeenCalled()
  })

  it('hält höchstens 12 Bilder im Zwischenspeicher', async () => {
    for (let i = 0; i < 14; i++) {
      const { result, unmount } = renderHook(() => useImageData('p1', image(`i${i}`)), {
        wrapper: signedIn,
      })
      await waitFor(() => expect(result.current.data).toBe(`main-i${i}`))
      unmount()
    }
    vi.mocked(fetchImageData).mockClear()
    const { result } = renderHook(() => useImageData('p1', image('i0')), { wrapper: signedIn })
    await waitFor(() => expect(result.current.data).toBe('main-i0'))
    expect(fetchImageData).toHaveBeenCalledOnce() // i0 war schon verdrängt
    const recent = renderHook(() => useImageData('p1', image('i13')), { wrapper: signedIn })
    await waitFor(() => expect(recent.result.current.data).toBe('main-i13'))
    expect(fetchImageData).toHaveBeenCalledOnce() // i13 kam aus dem Speicher
  })
})
