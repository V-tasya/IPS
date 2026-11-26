import { useQueryClient } from '@tanstack/react-query'

import { getGetWifiScansQueryKey } from '@/api/generated/maps/maps'
import type { GetWifiScansParams, WifiScanResponse } from '@/api/generated/model'
import { getListWifiNetworksQueryKey } from '@/api/generated/wifi-networks/wifi-networks'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { mapWifiScansTopic } from '@/lib/ws-topics'

// The REST list is newest first and holds at most `limit` scans.
function withScan(scans: WifiScanResponse[], scan: WifiScanResponse, limit: number | undefined) {
  const next = [scan, ...scans.filter((item) => item.id !== scan.id)].toSorted(
    (a, b) => Date.parse(b.measured_at) - Date.parse(a.measured_at)
  )
  return limit === undefined ? next : next.slice(0, limit)
}

// Writes the new heatmap points of the map into the cache of its REST query. A scan can show a
// network not measured on the map before, so the list of networks is read again.
export function useMapWifiScanEvents(mapId: string, params: GetWifiScansParams) {
  const queryClient = useQueryClient()
  useWsTopics(mapId === '' ? [] : [mapWifiScansTopic(mapId)])

  useWsMessage('map_wifi_scan', ({ scan }) => {
    queryClient.setQueryData<WifiScanResponse[]>(
      getGetWifiScansQueryKey(mapId, params),
      (scans) => scans && withScan(scans, scan, params.limit)
    )
    void queryClient.invalidateQueries({ queryKey: getListWifiNetworksQueryKey() })
  })
}
