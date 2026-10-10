import { useWsStore } from '@/stores/data/ws-store'

export function useWsStatus() {
  const status = useWsStore((state) => state.status)
  const lastError = useWsStore((state) => state.lastError)

  return { status, lastError }
}
