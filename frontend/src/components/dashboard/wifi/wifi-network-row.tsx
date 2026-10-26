import type { WifiMeasurementResponse, WifiNetworkResponse } from '@/api/generated/model'
import { CopyableValue } from '@/components/dashboard/copyable-value'
import { DetailItem, DetailList, SidebarRow } from '@/components/dashboard/sidebar/sidebar-row'
import { WifiSignalIcon } from '@/components/dashboard/wifi/wifi-signal-icon'
import { Skeleton } from '@/components/ui/skeleton'
import { EMPTY_VALUE, formatMac, formatRelativeTime, formatDbm } from '@/lib/format'
import { cn } from '@/lib/utils'
import { wifiNetworkLabel, wifiSignalLevel } from '@/lib/wifi/networks'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function WifiNetworkRow({
  network,
  signal,
  reachable
}: {
  network: WifiNetworkResponse
  signal: WifiMeasurementResponse | null | undefined
  // Seen by the latest scan of the tag.
  reachable: boolean
}) {
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  const unreachable = Boolean(signal) && !reachable
  const reading = !signal ? EMPTY_VALUE : unreachable ? 'Unreachable' : formatDbm(signal.rssi_dbm)

  return (
    <SidebarRow
      value={network.id}
      header={
        <>
          <WifiSignalIcon level={reachable ? wifiSignalLevel(signal?.rssi_dbm) : 0} />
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
            <span
              className={cn(
                'shrink-0 text-xs font-normal text-muted-foreground',
                !unreachable && 'font-mono tabular-nums'
              )}
            >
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
        <DetailItem label="Signal">
          {unreachable ? <span className="font-sans">{reading}</span> : reading}
        </DetailItem>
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
