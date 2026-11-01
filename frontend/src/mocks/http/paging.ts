// The paging of the list endpoints: newest first, `limit` items not older than `since` and older
// than `before`.
export function page<T>(
  items: T[],
  { limit, since, before }: { limit: number; since?: string | null; before?: string | null },
  timestamp: (item: T) => string
) {
  const inRange = items.filter((item) => {
    const time = Date.parse(timestamp(item))
    return (!since || time >= Date.parse(since)) && (!before || time < Date.parse(before))
  })
  return inRange.slice(0, limit)
}
