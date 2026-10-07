import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { updateThemeColorMeta } from '@/lib/theme'

export type Theme = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'ips-theme'

type ThemeStore = {
  theme: Theme
  setTheme: (theme: Theme) => void
  toggleTheme: () => void
}

function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  updateThemeColorMeta()
}

function readStoredTheme(): Theme {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY)
    if (!raw) {
      return 'dark' // default theme when nothing is stored yet
    }

    const parsed = JSON.parse(raw) as { state?: { theme?: unknown } }
    return isTheme(parsed.state?.theme) ? parsed.state.theme : 'dark'
  } catch {
    return 'dark'
  }
}

// Apply before React mounts to avoid a light-mode flash.
const initialTheme = readStoredTheme()
applyTheme(initialTheme)

export const useThemeStore = create<ThemeStore>()(
  persist(
    (set, get) => ({
      theme: initialTheme,
      setTheme: (theme) => {
        applyTheme(theme)
        set({ theme })
      },
      toggleTheme: () => {
        const theme = get().theme === 'dark' ? 'light' : 'dark'
        applyTheme(theme)
        set({ theme })
      }
    }),
    {
      name: THEME_STORAGE_KEY,
      onRehydrateStorage: () => (state) => {
        applyTheme(state?.theme ?? 'dark')
      }
    }
  )
)
