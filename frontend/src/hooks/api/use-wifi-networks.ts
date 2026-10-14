import { useQueries } from '@tanstack/react-query'

import type { WifiMeasurementResponse } from '@/api/generated/model'
import {
  getListWifiMeasurementsQueryOptions,
  useGetWifiNetwork,
  useListWifiNetworks
} from '@/api/generated/wifi-networks/wifi-networks'

const SIGNAL_REFETCH_MS = 15_000

function latestMeasurement(measurements: WifiMeasurementResponse[]) {
  return measurements[0] ?? null
}

export function useWifiNetworks() {
  return useListWifiNetworks()
}

export function useWifiNetwork(networkId: string | null) {
  return useGetWifiNetwork(networkId ?? '', {
    query: { enabled: networkId !== null && networkId !== '' }
  })
}

export function useWifiSignals(networkIds: readonly string[]) {
  return useQueries({
    queries: networkIds.map((networkId) =>
      getListWifiMeasurementsQueryOptions(
        networkId,
        { limit: 1 },
        { query: { select: latestMeasurement, refetchInterval: SIGNAL_REFETCH_MS } }
      )
    ),
    combine: (results): Record<string, WifiMeasurementResponse | null | undefined> =>
      Object.fromEntries(
        results.map((result, index) => [
          networkIds[index],
          result.isPending ? undefined : (result.data ?? null)
        ])
      )
  })
}
