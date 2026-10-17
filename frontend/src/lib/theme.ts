import { flushSync } from 'react-dom'

export type Theme = 'light' | 'dark'

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark'
}

function getThemeBackgroundColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
}

function updateThemeColorMeta(): void {
  const background = getThemeBackgroundColor()
  if (!background) {
    return
  }

  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
}

export function withThemeTransition(update: () => void) {
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if (!('startViewTransition' in document) || reduceMotion) {
    update()
    return
  }

  document.startViewTransition(() => {
    flushSync(update)
  })
}

export function applyTheme(theme: Theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  updateThemeColorMeta()
}
