import { act, render, screen } from '@testing-library/react'
import type { User } from 'firebase/auth'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Pattern } from '@/domain/pattern'
import { AuthContext } from './useAuth'
import { usePattern } from './usePattern'
import { usePatterns } from './usePatterns'

const repo = vi.hoisted(() => ({
  subscribePatterns: vi.fn(),
  subscribePattern: vi.fn(),
}))
vi.mock('@/firebase/patternsRepo', () => repo)

const user = { uid: 'u1' } as User
const pattern = { id: 'p1', title: 'Wal' } as Pattern

function List() {
  const { patterns, loading, error } = usePatterns()
  return (
    <div>
      {loading
        ? 'lädt'
        : error
          ? `Fehler: ${error}`
          : patterns.map((p) => p.title).join(',') || 'leer'}
    </div>
  )
}
function One({ id }: { id: string }) {
  const { pattern: p, loading, error } = usePattern(id)
  return <div>{loading ? 'lädt' : error ? `Fehler: ${error}` : (p?.title ?? 'nicht gefunden')}</div>
}
const wrap = (ui: React.ReactNode, u: User | null = user) =>
  render(
    <AuthContext.Provider value={{ user: u, loading: false, error: null }}>
      {ui}
    </AuthContext.Provider>,
  )

beforeEach(() => vi.clearAllMocks())

describe('usePatterns', () => {
  it('lädt, zeigt Live-Updates und räumt das Abo auf', () => {
    const unsub = vi.fn()
    let push: (p: Pattern[]) => void = () => {}
    repo.subscribePatterns.mockImplementation((_uid, next) => {
      push = next
      return unsub
    })
    const { unmount } = wrap(<List />)
    expect(repo.subscribePatterns).toHaveBeenCalledWith(
      'u1',
      expect.any(Function),
      expect.any(Function),
    )
    expect(screen.getByText('lädt')).toBeInTheDocument()
    act(() => push([pattern]))
    expect(screen.getByText('Wal')).toBeInTheDocument()
    act(() => push([]))
    expect(screen.getByText('leer')).toBeInTheDocument()
    unmount()
    expect(unsub).toHaveBeenCalledOnce()
  })
  it('zeigt Fehler', () => {
    repo.subscribePatterns.mockImplementation((_u, _n, onError) => {
      onError('Keine Berechtigung.')
      return () => {}
    })
    wrap(<List />)
    expect(screen.getByText('Fehler: Keine Berechtigung.')).toBeInTheDocument()
  })
  it('abonniert ohne Anmeldung nichts', () => {
    wrap(<List />, null)
    expect(repo.subscribePatterns).not.toHaveBeenCalled()
    expect(screen.getByText('leer')).toBeInTheDocument()
  })
})

describe('usePattern', () => {
  it('liefert Pattern bzw. „nicht gefunden“ (null)', () => {
    let push: (p: Pattern | null) => void = () => {}
    repo.subscribePattern.mockImplementation((_u, _id, next) => {
      push = next
      return () => {}
    })
    wrap(<One id="p1" />)
    expect(repo.subscribePattern).toHaveBeenCalledWith(
      'u1',
      'p1',
      expect.any(Function),
      expect.any(Function),
    )
    expect(screen.getByText('lädt')).toBeInTheDocument()
    act(() => push(pattern))
    expect(screen.getByText('Wal')).toBeInTheDocument()
    act(() => push(null))
    expect(screen.getByText('nicht gefunden')).toBeInTheDocument()
  })
})
