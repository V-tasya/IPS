export function getThemeBackgroundColor(): string {
  return getComputedStyle(document.documentElement).getPropertyValue('--background').trim()
}

export function updateThemeColorMeta(): void {
  const background = getThemeBackgroundColor()
  if (!background) {
    return
  }

  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background)
}
