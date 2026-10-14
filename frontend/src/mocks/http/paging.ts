// The cursor paging of the list endpoints: newest first, `limit` items older than `before`.
export function page<T>(
  items: T[],
  { limit, before }: { limit: number; before?: string | null },
  timestamp: (item: T) => string
) {
  const older = before
    ? items.filter((item) => Date.parse(timestamp(item)) < Date.parse(before))
    : items
  return older.slice(0, limit)
}
