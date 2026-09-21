export type MapTheme = {
  canvas: { fill: string; stroke: string }
  anchor: { fill: string; stroke: string }
  tag: { fill: string; stroke: string }
  label: { fill: string; background: string }
}

const TAG_PURPLE = '#7c3aed'
const LABEL_FILL = '#ffffff'
const LABEL_BACKGROUND = 'rgba(9, 9, 11, 0.9)'
const MARKER_STROKE = '#ffffff'

function readCssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function toCanvasColor(color: string) {
  if (!color) {
    return '#000000'
  }

  const probe = document.createElement('span')
  probe.style.color = color
  document.documentElement.appendChild(probe)
  const rgb = getComputedStyle(probe).color
  probe.remove()
  return rgb || color
}

export function readMapTheme(_scheme: string): MapTheme {
  const card = toCanvasColor(readCssVar('--card'))
  const border = toCanvasColor(readCssVar('--border'))
  const primary = toCanvasColor(readCssVar('--primary'))

  return {
    canvas: { fill: card, stroke: border },
    anchor: { fill: primary, stroke: MARKER_STROKE },
    tag: { fill: TAG_PURPLE, stroke: MARKER_STROKE },
    label: { fill: LABEL_FILL, background: LABEL_BACKGROUND }
  }
}
