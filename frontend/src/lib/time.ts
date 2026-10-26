export function isNewer(timestamp: string, current: string | undefined) {
  return current === undefined || Date.parse(timestamp) > Date.parse(current)
}
