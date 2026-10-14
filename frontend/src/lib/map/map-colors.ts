export const MAP_COLORS = [
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
  { id: 'green', label: 'Green', hex: '#16a34a' },
  { id: 'orange', label: 'Orange', hex: '#ea580c' },
  { id: 'red', label: 'Red', hex: '#dc2626' },
  { id: 'slate', label: 'Slate', hex: '#475569' }
] as const

export type MapColor = (typeof MAP_COLORS)[number]['id']

const COLOR_IDS: readonly string[] = MAP_COLORS.map((item) => item.id)

export function isMapColor(value: unknown): value is MapColor {
  return typeof value === 'string' && COLOR_IDS.includes(value)
}

export function readMapColor(value: unknown, fallback: MapColor): MapColor {
  return isMapColor(value) ? value : fallback
}

export function mapColorHex(color: MapColor) {
  const match = MAP_COLORS.find((item) => item.id === color)
  return match?.hex ?? '#3b82f6'
}
