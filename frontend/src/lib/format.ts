import { formatDistanceToNowStrict } from 'date-fns'

export const EMPTY_VALUE = '—'
const NOW_THRESHOLD_MS = 3_000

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

  const date = new Date(timestamp)
  if (Math.abs(Date.now() - date.getTime()) < NOW_THRESHOLD_MS) {
    return 'Now'
  }

  return formatDistanceToNowStrict(date, { addSuffix: true })
}
