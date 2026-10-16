import { Router } from 'lucide-react'
import { useMemo } from 'react'

import { SidebarListState } from '@/components/dashboard/sidebar/sidebar-list-state'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { WifiNetworkRow } from '@/components/dashboard/wifi/wifi-network-row'
import { Accordion } from '@/components/ui/accordion'
import { useWifiNetworks, useWifiSignals } from '@/hooks/api/use-wifi-networks'
import { latestScanId } from '@/lib/wifi/networks'
import { useSidebarStore } from '@/stores/ui/sidebar-store'

export function WifiNetworkList() {
  const networks = useWifiNetworks()
  const networkIds = useMemo(
    () => (networks.data ?? []).map((network) => network.id),
    [networks.data]
  )
  const signals = useWifiSignals(networkIds)
  const scanId = latestScanId(Object.values(signals))
  const openNetworkId = useSidebarStore((state) => state.rows.networks ?? '')
  const setOpenRow = useSidebarStore((state) => state.setOpenRow)

  return (
    <SidebarSection id="networks" title="Networks" icon={Router}>
      <SidebarListState
        items={networks.data}
        error={networks.error}
        errorTitle="Could not load Wi-Fi networks"
        empty="No Wi-Fi networks scanned yet."
        onRetry={() => void networks.refetch()}
      >
        <Accordion
          type="single"
          collapsible
          className="-mx-2 w-auto"
          value={openNetworkId}
          onValueChange={(networkId) => setOpenRow('networks', networkId)}
        >
          {networks.data?.map((network) => (
            <WifiNetworkRow
              key={network.id}
              network={network}
              signal={signals[network.id]}
              reachable={signals[network.id]?.telemetry_message_id === scanId}
            />
          ))}
        </Accordion>
      </SidebarListState>
    </SidebarSection>
  )
}
