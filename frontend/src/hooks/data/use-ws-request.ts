import { useWsStore } from '@/stores/data/ws-store'

export function useWsRequest() {
  return useWsStore((state) => state.request)
}
