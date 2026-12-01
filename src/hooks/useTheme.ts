import { useEffect } from 'react'
import { applyTheme, parseTheme, THEME_KEY, type ThemePref } from '@/lib/theme'
import { useStoredState } from './useStoredState'

/** Gewähltes Design (System/Hell/Dunkel): wird in `localStorage` gemerkt und sofort angewendet. */
export function useTheme(): [ThemePref, (pref: ThemePref) => void] {
  const [pref, setPref] = useStoredState<ThemePref>(THEME_KEY, 'system', parseTheme)
  useEffect(() => {
    applyTheme(pref)
  }, [pref])
  return [pref, setPref]
}
