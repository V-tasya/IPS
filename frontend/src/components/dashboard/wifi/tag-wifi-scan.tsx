import { useState } from 'react'

import { errorMessage } from '@/api/error'
import type { DeviceResponse } from '@/api/generated/model'
import { DetailAction, DetailItem, DetailList } from '@/components/dashboard/sidebar/sidebar-row'
import { ScanConfigDialog } from '@/components/dashboard/wifi/scan-config-dialog'
import { WifiSignalIcon } from '@/components/dashboard/wifi/wifi-signal-icon'
import { useScanConfig, useWifiScan } from '@/hooks/api/use-wifi-networks'
import { EMPTY_VALUE, formatDbm, formatRelativeTime } from '@/lib/format'
import { cn } from '@/lib/utils'
import { wifiNetworkName, wifiSignalLevel } from '@/lib/wifi/networks'
import type { WifiScanResult } from '@/stores/data/wifi-scan-store'

function scanFilterLabel(count: number | undefined) {
  if (count === undefined) {
    return EMPTY_VALUE
  }
  if (count === 0) {
    return 'All networks'
  }
  return count === 1 ? '1 network' : `${count} networks`
}

function ScanResultList({ result }: { result: WifiScanResult }) {
  if (result.networks.length === 0) {
    return <p className="text-xs text-muted-foreground">The last scan found no networks.</p>
  }

  const networks = result.networks.toSorted(
    (a, b) =>
      (b.last_measurement?.rssi_dbm ?? -Infinity) - (a.last_measurement?.rssi_dbm ?? -Infinity)
  )

  return (
    <ul aria-label="Networks found by the last scan" className="space-y-1 text-xs">
      {networks.map((network) => {
        const rssi = network.last_measurement?.rssi_dbm
        const { name, detail } = wifiNetworkName(result.networks, network)

        return (
          <li key={network.id} className="flex items-center gap-2">
            <WifiSignalIcon level={wifiSignalLevel(rssi)} />
            <span
              className={cn(
                'min-w-0 flex-1 truncate',
                !network.ssid && 'text-muted-foreground italic'
              )}
            >
              {name}
              {detail ? (
                <span className="ml-1.5 font-mono text-muted-foreground not-italic">{detail}</span>
              ) : null}
            </span>
            <span className="shrink-0 font-mono text-muted-foreground tabular-nums">
              {rssi === undefined ? EMPTY_VALUE : formatDbm(rssi)}
            </span>
          </li>
        )
      })}
    </ul>
  )
}

// Scanning on demand and the scan filter of one tag.
export function TagWifiScan({ device }: { device: DeviceResponse }) {
  const { scan, scanning, error, unanswered, result } = useWifiScan(device.id)
  const config = useScanConfig(device.id)
  const [filterOpen, setFilterOpen] = useState(false)
  const filterLabel = scanFilterLabel(config.data?.length)

  return (
    <div className="mt-2.5 space-y-2.5 border-t pt-2.5">
      <DetailList>
        <DetailItem
          label={
            <span className="flex items-baseline gap-2">
              Scan filter
              <DetailAction onClick={() => setFilterOpen(true)}>Choose</DetailAction>
            </span>
          }
        >
          <span className={cn(config.data?.length === 0 && 'font-sans')}>{filterLabel}</span>
        </DetailItem>
        <DetailItem
          label={
            <span className="flex items-baseline gap-2">
              Last scan
              <DetailAction disabled={scanning} onClick={scan}>
                Scan
              </DetailAction>
            </span>
          }
        >
          {scanning ? (
            <span className="font-sans">Scanning…</span>
          ) : (
            formatRelativeTime(result?.receivedAt)
          )}
        </DetailItem>
      </DetailList>
      {result && !scanning ? <ScanResultList result={result} /> : null}
      {!scanning && (error || unanswered) ? (
        <p role="alert" className="text-xs text-destructive">
          {error ? errorMessage(error) : 'The tag did not answer the scan request.'}
        </p>
      ) : null}
      <ScanConfigDialog device={device} open={filterOpen} onOpenChange={setFilterOpen} />
    </div>
  )
}
