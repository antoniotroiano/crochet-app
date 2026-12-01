import { renderHook, waitFor } from '@testing-library/react'
import type { User } from 'firebase/auth'
import type { ReactNode } from 'react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { PatternImage } from '@/domain/image'
import { migrateLegacyImages, subscribeImages } from '@/firebase/imagesRepo'
import { AuthContext } from './useAuth'
import { usePatternImages } from './usePatternImages'

vi.mock('@/firebase/imagesRepo', () => ({
  subscribeImages: vi.fn(),
  migrateLegacyImages: vi.fn(() => Promise.resolve()),
}))

const image = (id: string, data?: string): PatternImage => ({
  id,
  thumb: `t-${id}`,
  width: 1,
  height: 1,
  createdAt: 1,
  data,
})

let emit: (images: PatternImage[]) => void
const wrapper = ({ children }: { children: ReactNode }) => (
  <AuthContext.Provider value={{ user: { uid: 'u1' } as User, loading: false, error: null }}>
    {children}
  </AuthContext.Provider>
)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(migrateLegacyImages).mockResolvedValue(undefined)
  vi.mocked(subscribeImages).mockImplementation((_u, _p, onNext) => {
    emit = onNext
    return () => {}
  })
})

describe('usePatternImages: Umzug alter Fotos', () => {
  it('lässt Fotos im neuen Format in Ruhe', async () => {
    const { result } = renderHook(() => usePatternImages('p-neu'), { wrapper })
    emit([image('a'), image('b')])
    await waitFor(() => expect(result.current.images).toHaveLength(2))
    expect(migrateLegacyImages).not.toHaveBeenCalled()
  })

  it('zieht alte Fotos einmal um, auch wenn zwei Hooks die Anleitung beobachten', async () => {
    const a = renderHook(() => usePatternImages('p-alt'), { wrapper })
    const emitFirst = emit
    const b = renderHook(() => usePatternImages('p-alt'), { wrapper })
    const emitSecond = emit
    const legacy = [image('a', 'data:old-a'), image('b'), image('c', 'data:old-c')]
    emitFirst(legacy)
    emitSecond(legacy)
    await waitFor(() => expect(migrateLegacyImages).toHaveBeenCalled())
    expect(migrateLegacyImages).toHaveBeenCalledOnce()
    const [uid, patternId, moved] = vi.mocked(migrateLegacyImages).mock.calls[0]
    expect([uid, patternId]).toEqual(['u1', 'p-alt'])
    expect(moved.map((i) => i.id)).toEqual(['a', 'c']) // nur die alten
    a.unmount()
    b.unmount()
  })

  it('versucht es nach einem Fehler beim nächsten Öffnen erneut', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.mocked(migrateLegacyImages).mockRejectedValueOnce(new Error('offline'))
    const first = renderHook(() => usePatternImages('p-retry'), { wrapper })
    emit([image('a', 'data:old-a')])
    await waitFor(() => expect(migrateLegacyImages).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(console.warn).toHaveBeenCalled())
    first.unmount()
    const second = renderHook(() => usePatternImages('p-retry'), { wrapper })
    emit([image('a', 'data:old-a')])
    await waitFor(() => expect(migrateLegacyImages).toHaveBeenCalledTimes(2))
    second.unmount()
  })
})
