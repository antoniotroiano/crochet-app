import Card from '@/components/ui/Card'
import { ToggleChip } from '@/components/ui/Chip'
import { useTheme } from '@/hooks/useTheme'
import { THEME_LABEL, type ThemePref } from '@/lib/theme'

const OPTIONS: ThemePref[] = ['system', 'light', 'dark']

export default function ThemeCard() {
  const [pref, setPref] = useTheme()
  return (
    <Card as="section" aria-labelledby="theme-title" className="space-y-3">
      <h2 id="theme-title" className="text-lg font-semibold">
        Darstellung
      </h2>
      <div role="group" aria-label="Design" className="flex flex-wrap gap-2">
        {OPTIONS.map((option) => (
          <ToggleChip key={option} pressed={pref === option} onClick={() => setPref(option)}>
            {THEME_LABEL[option]}
          </ToggleChip>
        ))}
      </div>
      <p className="text-sm text-stone-500 dark:text-stone-400">
        „System“ folgt der Einstellung deines Geräts.
      </p>
    </Card>
  )
}
