export function secondsAgo(seconds: number) {
  return new Date(Date.now() - seconds * 1000).toISOString()
}

export const CREATED_AT = '2026-10-01T08:00:00Z'
