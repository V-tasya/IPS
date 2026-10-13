import type { WifiMeasurementResponse, WifiNetworkResponse } from '@/api/generated/model'
import { CopyableValue } from '@/components/dashboard/copyable-value'
import { DetailItem, DetailList, SidebarRow } from '@/components/dashboard/sidebar-row'
import { WifiSignalIcon } from '@/components/dashboard/wifi/wifi-signal-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { EMPTY_VALUE, formatMac, formatRelativeTime } from '@/lib/format'
import { formatDbm } from '@/lib/map/heatmap-samples'
import { cn } from '@/lib/utils'
import { wifiNetworkLabel, wifiSignalLevel } from '@/lib/wifi'
import { useDebugStore } from '@/stores/ui/debug-store'

export function WifiNetworkRow({
  network,
  signal
}: {
  network: WifiNetworkResponse
  signal: WifiMeasurementResponse | null | undefined
}) {
  const showDebugInfo = useDebugStore((state) => state.showDebugInfo)
  const reading = signal ? formatDbm(signal.rssi_dbm) : EMPTY_VALUE

  return (
    <SidebarRow
      value={network.id}
      header={
        <>
          <WifiSignalIcon level={wifiSignalLevel(signal?.rssi_dbm)} />
          <span
            className={cn(
              'min-w-0 flex-1 truncate',
              !network.ssid && 'text-muted-foreground italic'
            )}
          >
            {wifiNetworkLabel(network)}
          </span>
          {signal === undefined ? (
            <Skeleton className="h-3 w-12 shrink-0" />
          ) : (
            <span className="shrink-0 text-xs font-normal text-muted-foreground tabular-nums">
              {reading}
            </span>
          )}
        </>
      }
    >
      <DetailList>
        <DetailItem label="BSSID">
          <CopyableValue value={formatMac(network.mac)} label="BSSID" />
        </DetailItem>
        <DetailItem label="Channel">{network.channel}</DetailItem>
        <DetailItem label="Signal">{reading}</DetailItem>
        <DetailItem label="Last measured">{formatRelativeTime(signal?.measured_at)}</DetailItem>
        {showDebugInfo ? (
          <DetailItem label="UUID">
            <CopyableValue value={network.id} label="UUID" />
          </DetailItem>
        ) : null}
      </DetailList>
    </SidebarRow>
  )
}
