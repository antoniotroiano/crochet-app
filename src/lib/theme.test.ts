import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyTheme, initTheme, parseTheme, resolveTheme, THEME_KEY } from './theme'

function mockSystem(dark: boolean) {
  const listeners: (() => void)[] = []
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => ({
      matches: dark,
      addEventListener: (_: string, fn: () => void) => listeners.push(fn),
      removeEventListener: () => {},
    })),
  )
  return {
    switchTo(next: boolean) {
      vi.stubGlobal(
        'matchMedia',
        vi.fn(() => ({ matches: next, addEventListener: () => {}, removeEventListener: () => {} })),
      )
      listeners.forEach((fn) => fn())
    },
  }
}

beforeEach(() => {
  document.documentElement.className = ''
  document.documentElement.removeAttribute('style')
  document.head.querySelectorAll('meta[data-theme-override]').forEach((m) => m.remove())
  localStorage.clear()
})
afterEach(() => vi.unstubAllGlobals())

describe('parseTheme / resolveTheme', () => {
  it('akzeptiert nur die drei Werte', () => {
    expect(parseTheme('dark')).toBe('dark')
    expect(parseTheme('light')).toBe('light')
    expect(parseTheme('system')).toBe('system')
    expect(parseTheme('blau')).toBeUndefined()
  })
  it('löst „System“ über die Geräteeinstellung auf', () => {
    expect(resolveTheme('system', true)).toBe('dark')
    expect(resolveTheme('system', false)).toBe('light')
    expect(resolveTheme('light', true)).toBe('light')
    expect(resolveTheme('dark', false)).toBe('dark')
  })
})

describe('applyTheme', () => {
  it('setzt Klasse und color-scheme; „System“ folgt dem Gerät', () => {
    mockSystem(true)
    expect(applyTheme('system')).toBe('dark')
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe('dark')
    expect(applyTheme('light')).toBe('light')
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    expect(document.documentElement.style.colorScheme).toBe('light')
  })

  it('überstimmt die Theme-Farbe nur bei ausdrücklicher Wahl', () => {
    mockSystem(false)
    applyTheme('dark')
    const meta = document.head.querySelector<HTMLMetaElement>('meta[data-theme-override]')
    expect(meta?.content).toBe('#1c1917')
    applyTheme('light')
    expect(document.head.querySelectorAll('meta[data-theme-override]')).toHaveLength(1)
    expect(document.head.querySelector<HTMLMetaElement>('meta[data-theme-override]')?.content).toBe(
      '#e11d48',
    )
    applyTheme('system')
    expect(document.head.querySelector('meta[data-theme-override]')).toBeNull()
  })

  it('kommt ohne matchMedia aus (jsdom, alte Browser)', () => {
    vi.stubGlobal('matchMedia', undefined)
    expect(applyTheme('system')).toBe('light')
  })
})

describe('initTheme', () => {
  it('wendet das gespeicherte Design an', () => {
    mockSystem(false)
    localStorage.setItem(THEME_KEY, 'dark')
    initTheme()
    expect(document.documentElement.classList.contains('dark')).toBe(true)
  })
  it('folgt bei „System“ dem Wechsel des Geräts, bei fester Wahl nicht', () => {
    const system = mockSystem(false)
    initTheme()
    expect(document.documentElement.classList.contains('dark')).toBe(false)
    system.switchTo(true)
    expect(document.documentElement.classList.contains('dark')).toBe(true)
    localStorage.setItem(THEME_KEY, 'light')
    applyTheme('light')
    system.switchTo(true)
    expect(document.documentElement.classList.contains('dark')).toBe(false)
  })
})
