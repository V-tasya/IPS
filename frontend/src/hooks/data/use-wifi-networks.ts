import { useGetWifiNetwork, useListWifiNetworks } from '@/api/generated/wifi-networks/wifi-networks'

export function useWifiNetworks() {
  return useListWifiNetworks()
}

export function useWifiNetwork(networkId: string | null) {
  return useGetWifiNetwork(networkId ?? '', {
    query: { enabled: networkId !== null && networkId !== '' }
  })
}
