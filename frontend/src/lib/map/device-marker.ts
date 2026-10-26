export const DEVICE_MARKER_STYLES = [
  { id: 'square', label: 'Square' },
  { id: 'circle', label: 'Circle' }
] as const

export const MARKER_SIZE_MIN = 16
export const MARKER_SIZE_MAX = 72

export type DeviceMarkerStyle = (typeof DEVICE_MARKER_STYLES)[number]['id']

export function isDeviceMarkerStyle(value: unknown): value is DeviceMarkerStyle {
  return value === 'square' || value === 'circle'
}
