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

// Which markers carry a badge with the last two characters of the device's MAC address.
export const MAC_BADGE_OPTIONS = [
  { id: 'none', label: 'None' },
  { id: 'tags', label: 'Tags' },
  { id: 'anchors', label: 'Anchors' },
  { id: 'both', label: 'Both' }
] as const

export type MacBadge = (typeof MAC_BADGE_OPTIONS)[number]['id']

export function isMacBadge(value: unknown): value is MacBadge {
  return MAC_BADGE_OPTIONS.some((option) => option.id === value)
}
