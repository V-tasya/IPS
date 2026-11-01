export function secondsAgo(seconds: number, from = Date.now()) {
  return new Date(from - seconds * 1000).toISOString()
}

export const CREATED_AT = '2026-10-01T08:00:00Z'
