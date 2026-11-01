import { useGetWifiNetwork, useListWifiNetworks } from '@/api/generated/wifi-networks/wifi-networks'
import { useActiveMap } from '@/hooks/api/use-maps'

const SIGNAL_REFETCH_MS = 15_000

// The networks measured on the open map, each with its newest measurement there.
export function useWifiNetworks() {
  const { map, maps } = useActiveMap()

  return useListWifiNetworks(map ? { map_id: map.id } : undefined, {
    query: {
      enabled: !maps.isPending,
      refetchInterval: ({ state }) => (state.data === undefined ? false : SIGNAL_REFETCH_MS)
    }
  })
}

export function useWifiNetwork(networkId: string | null) {
  return useGetWifiNetwork(networkId ?? '', {
    query: { enabled: networkId !== null && networkId !== '' }
  })
}
