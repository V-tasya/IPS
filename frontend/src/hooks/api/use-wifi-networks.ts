import { useQueryClient } from '@tanstack/react-query'

import {
  getGetScanConfigQueryKey,
  useGetScanConfig,
  useRequestWifiScan,
  useSetScanConfig
} from '@/api/generated/devices/devices'
import type { DeviceResponse } from '@/api/generated/model'
import { useGetWifiNetwork, useListWifiNetworks } from '@/api/generated/wifi-networks/wifi-networks'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useWifiScanStore } from '@/stores/data/wifi-scan-store'

const SIGNAL_REFETCH_MS = 15_000

// The networks measured on the open map, each with its newest measurement there: scans with a tag
// position on the map and scans of a tag pinned to it.
export function useWifiNetworks() {
  const { map, maps } = useActiveMap()

  return useListWifiNetworks(map ? { map_id: map.id } : undefined, {
    query: {
      enabled: !maps.isPending,
      refetchInterval: ({ state }) => (state.data === undefined ? false : SIGNAL_REFETCH_MS)
    }
  })
}

// The networks a tag can be told to scan: those of the map it is pinned to, or every known network
// while it is not pinned, so a new tag can be set up right after its first scan.
export function useTagWifiNetworks(device: DeviceResponse) {
  const mapId = device.pinned_map_id
  return useListWifiNetworks(mapId ? { map_id: mapId } : undefined, {
    query: {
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
