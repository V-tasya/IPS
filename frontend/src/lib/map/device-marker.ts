export const DEVICE_MARKER_STYLES = [
  { id: 'square', label: 'Square' },
  { id: 'circle', label: 'Circle' }
] as const

export const DEVICE_MARKER_COLORS = [
  { id: 'blue', label: 'Blue', hex: '#3b82f6' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
  { id: 'green', label: 'Green', hex: '#16a34a' },
  { id: 'orange', label: 'Orange', hex: '#ea580c' },
  { id: 'red', label: 'Red', hex: '#dc2626' },
  { id: 'slate', label: 'Slate', hex: '#475569' }
] as const

export const MARKER_SIZE_MIN = 16
export const MARKER_SIZE_MAX = 72
export const MARKER_SIZE_DEFAULT = 32
export const HEATMAP_OPACITY_MIN = 0
export const HEATMAP_OPACITY_MAX = 1
export const HEATMAP_OPACITY_DEFAULT = 0.4
export const HEATMAP_INTENSITY_MIN = 0
export const HEATMAP_INTENSITY_MAX = 1
export const HEATMAP_INTENSITY_DEFAULT = 0.5
export const SAMPLE_DOT_MIN = 2
export const SAMPLE_DOT_MAX = 72
export const SAMPLE_DOT_DEFAULT = 4

export type DeviceMarkerStyle = (typeof DEVICE_MARKER_STYLES)[number]['id']
export type DeviceMarkerColor = (typeof DEVICE_MARKER_COLORS)[number]['id']

const COLOR_IDS: readonly string[] = DEVICE_MARKER_COLORS.map((item) => item.id)

export function isDeviceMarkerStyle(value: unknown): value is DeviceMarkerStyle {
  return value === 'square' || value === 'circle'
}

export function isDeviceMarkerColor(value: unknown): value is DeviceMarkerColor {
  return typeof value === 'string' && COLOR_IDS.includes(value)
}

export function readMarkerStyle(value: unknown): DeviceMarkerStyle {
  if (value === 'square' || value === 'rect') {
    return 'square'
  }

  if (value === 'circle' || value === 'circle-beside' || value === 'circle-inside') {
    return 'circle'
  }

  return 'circle'
}

export function readMarkerSize(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return MARKER_SIZE_DEFAULT
  }

  return Math.min(MARKER_SIZE_MAX, Math.max(MARKER_SIZE_MIN, Math.round(value)))
}

export function readSampleDotSize(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return SAMPLE_DOT_DEFAULT
  }

  return Math.min(SAMPLE_DOT_MAX, Math.max(SAMPLE_DOT_MIN, Math.round(value)))
}

export function readHeatmapOpacity(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return HEATMAP_OPACITY_DEFAULT
  }

  return Math.min(HEATMAP_OPACITY_MAX, Math.max(HEATMAP_OPACITY_MIN, value))
}

export function readHeatmapIntensity(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return HEATMAP_INTENSITY_DEFAULT
  }

  return Math.min(HEATMAP_INTENSITY_MAX, Math.max(HEATMAP_INTENSITY_MIN, value))
}

export function readMarkerColor(value: unknown, fallback: DeviceMarkerColor): DeviceMarkerColor {
  if (value === 'primary' || value === 'default') {
    return fallback
  }

  return isDeviceMarkerColor(value) ? value : fallback
}

export function resolveMarkerFill(color: DeviceMarkerColor) {
  const match = DEVICE_MARKER_COLORS.find((item) => item.id === color)
  return match?.hex ?? '#3b82f6'
}
