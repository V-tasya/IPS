import { useWsStore } from '@/stores/data/ws-store'

const REFETCH_LIVE_MS = 60_000
const REFETCH_MS = 15_000

// The refetch of a query that WebSocket events also update. With the WebSocket open it only
// catches what the events missed, and TanStack Query restarts it whenever the data changes, so
// while events arrive no request is sent. A query without data waits for Retry: refetching it would
// turn its error back into loading.
export function useFallbackRefetchInterval() {
  const open = useWsStore((state) => state.status === 'open')
  const interval = open ? REFETCH_LIVE_MS : REFETCH_MS

  return ({ state }: { state: { data: unknown } }) => (state.data === undefined ? false : interval)
}
