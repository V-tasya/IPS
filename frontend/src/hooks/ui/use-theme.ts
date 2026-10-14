import { useSettingsStore } from '@/stores/ui/settings-store'

export function useTheme() {
  const theme = useSettingsStore((state) => state.theme)
  const setTheme = useSettingsStore((state) => state.setTheme)
  const toggleTheme = useSettingsStore((state) => state.toggleTheme)

  return { theme, setTheme, toggleTheme }
}
