export type MapTheme = {
  canvas: { fill: string; stroke: string }
  foreground: string
  primary: string
  ring: string
  label: { fill: string; background: string }
}

function readCssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function toCanvasColor(color: string) {
  if (!color) {
    return '#000000'
  }

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d')
  if (!context) {
    return '#000000'
  }

  context.fillStyle = '#000000'
  context.fillStyle = color
  const normalized = context.fillStyle
  return normalized.startsWith('#') ? normalized : '#000000'
}

export function readMapTheme(_scheme: string): MapTheme {
  return {
    canvas: {
      fill: toCanvasColor(readCssVar('--card')),
      stroke: toCanvasColor(readCssVar('--border'))
    },
    foreground: toCanvasColor(readCssVar('--foreground')),
    primary: toCanvasColor(readCssVar('--primary')),
    ring: toCanvasColor(readCssVar('--ring')),
    label: {
      fill: toCanvasColor(readCssVar('--popover-foreground')),
      background: toCanvasColor(readCssVar('--popover'))
    }
  }
}
