import { useQueryClient } from '@tanstack/react-query'

import { getListWifiNetworksQueryKey } from '@/api/generated/wifi-networks/wifi-networks'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { WIFI_SCANS_TOPIC } from '@/lib/ws-topics'
import { useWifiScanStore } from '@/stores/data/wifi-scan-store'

const TOPICS = [WIFI_SCANS_TOPIC]

// Keeps the newest scan of each tag and ends the wait for a scan started from the dashboard.
// The event is not tied to a map, so the lists of networks are read again instead of patched.
export function useWifiScanEvents() {
  const queryClient = useQueryClient()
  const finishScan = useWifiScanStore((state) => state.finishScan)
  useWsTopics(TOPICS)

  useWsMessage('wifi_scan', (message) => {
    finishScan(message)
    void queryClient.invalidateQueries({ queryKey: getListWifiNetworksQueryKey() })
  })
}
