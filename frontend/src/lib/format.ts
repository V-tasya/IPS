import { formatDistanceToNowStrict } from 'date-fns'

export const EMPTY_VALUE = '—'

// "plan.final.png" becomes "plan.final". A name without an extension is kept whole.
export function fileBaseName(fileName: string) {
  const dot = fileName.lastIndexOf('.')
  return dot > 0 ? fileName.slice(0, dot) : fileName
}

export function formatDbm(rssi: number) {
  return `${Math.round(rssi)} dBm`
}

export function formatMac(mac: string) {
  return mac.toUpperCase()
}

export function formatRelativeTime(timestamp: string | null | undefined) {
  if (!timestamp) {
    return 'Never'
  }

  return formatDistanceToNowStrict(new Date(timestamp), { addSuffix: true })
}
