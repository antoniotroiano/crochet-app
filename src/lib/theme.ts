export type ThemePref = 'system' | 'light' | 'dark'

export const THEME_KEY = 'maschenwerk.theme'
export const THEME_LABEL: Record<ThemePref, string> = {
  system: 'System',
  light: 'Hell',
  dark: 'Dunkel',
}
const THEME_COLOR = { light: '#e11d48', dark: '#1c1917' }

export function parseTheme(raw: string): ThemePref | undefined {
  return raw === 'system' || raw === 'light' || raw === 'dark' ? raw : undefined
}

export function resolveTheme(pref: ThemePref, systemDark: boolean): 'light' | 'dark' {
  if (pref === 'system') return systemDark ? 'dark' : 'light'
  return pref
}

const systemQuery = () => window.matchMedia?.('(prefers-color-scheme: dark)')

/**
 * Setzt die Klasse `dark` auf `<html>` (Tailwind: `@custom-variant dark`), `color-scheme` und die
 * Theme-Farbe der Browserleiste. Bei „System“ gilt wieder die Meta-Angabe aus `index.html`.
 * Das Skript in `index.html` macht dasselbe vor dem ersten Rendern, damit nichts aufblitzt.
 */
export function applyTheme(pref: ThemePref): 'light' | 'dark' {
  const effective = resolveTheme(pref, systemQuery()?.matches ?? false)
  const root = document.documentElement
  root.classList.toggle('dark', effective === 'dark')
  root.style.colorScheme = effective

  const override = document.head.querySelector<HTMLMetaElement>('meta[data-theme-override]')
  if (pref === 'system') {
    override?.remove()
  } else {
    const meta = override ?? document.createElement('meta')
    meta.name = 'theme-color'
    meta.dataset.themeOverride = ''
    meta.content = THEME_COLOR[effective]
    // Als erstes `theme-color`, damit es die media-abhängigen Angaben überstimmt.
    if (!override) document.head.prepend(meta)
  }
  return effective
}

function storedTheme(): ThemePref {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY) ?? '') ?? 'system'
  } catch {
    return 'system'
  }
}

/** Beim Start: gespeichertes Design anwenden und bei „System“ den Wechsel des Betriebssystems mitmachen. */
export function initTheme(): void {
  applyTheme(storedTheme())
  systemQuery()?.addEventListener('change', () => {
    if (storedTheme() === 'system') applyTheme('system')
  })
}
