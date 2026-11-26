import { useQueryClient } from '@tanstack/react-query'

import {
  getGetScanConfigQueryKey,
  useGetScanConfig,
  useRequestWifiScan,
  useSetScanConfig
} from '@/api/generated/devices/devices'
import { useGetWifiNetwork, useListWifiNetworks } from '@/api/generated/wifi-networks/wifi-networks'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useWifiScanStore } from '@/stores/data/wifi-scan-store'

const SIGNAL_REFETCH_MS = 15_000

// The networks measured on the open map, each with its newest measurement there. Only scans
// taken with a tag position count, so the heatmaps use this list.
export function useWifiNetworks() {
  const { map, maps } = useActiveMap()

  return useListWifiNetworks(map ? { map_id: map.id } : undefined, {
    query: {
      enabled: !maps.isPending,
      refetchInterval: ({ state }) => (state.data === undefined ? false : SIGNAL_REFETCH_MS)
    }
  })
}

// Every network any tag has seen, on any map or none, including scans without a position.
export function useAllWifiNetworks(enabled = true) {
  return useListWifiNetworks(undefined, {
    query: {
      enabled,
      refetchInterval: ({ state }) => (state.data === undefined ? false : SIGNAL_REFETCH_MS)
    }
  })
}

export function useWifiNetwork(networkId: string | null) {
  return useGetWifiNetwork(networkId ?? '', {
    query: { enabled: networkId !== null && networkId !== '' }
  })
}

// Asks a tag to scan now. The result comes over the WebSocket (`useWifiScanEvents`).
export function useWifiScan(deviceId: string) {
  const scanning = useWifiScanStore((state) => deviceId in state.scanning)
  const result = useWifiScanStore((state) => state.results[deviceId] ?? null)
  const unanswered = useWifiScanStore((state) => deviceId in state.unanswered)
  const startScan = useWifiScanStore((state) => state.startScan)
  const request = useRequestWifiScan({
    mutation: { onSuccess: () => startScan(deviceId) }
  })

  return {
    scan: () => request.mutate({ deviceId }),
    scanning: scanning || request.isPending,
    error: request.error,
    unanswered,
    result
  }
}

// The networks a tag is told to scan. An empty list means no filter.
export function useScanConfig(deviceId: string) {
  return useGetScanConfig(deviceId, { query: { enabled: deviceId !== '' } })
}

export function useScanConfigMutation() {
  const queryClient = useQueryClient()

  return useSetScanConfig({
    mutation: {
      onSuccess: (networks, { deviceId }) => {
        queryClient.setQueryData(getGetScanConfigQueryKey(deviceId), networks)
      }
    }
  })
}
