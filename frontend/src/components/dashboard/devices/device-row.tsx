import type { DeviceResponse } from '@/api/generated/model'
import { CopyableValue } from '@/components/dashboard/copyable-value'
import { BatteryIndicator } from '@/components/dashboard/devices/battery-indicator'
import { DeviceStatusDot } from '@/components/dashboard/devices/device-status-dot'
import { DetailItem, DetailList, SidebarRow } from '@/components/dashboard/sidebar/sidebar-row'
import { Button } from '@/components/ui/button'
import type { DeviceLatestState } from '@/hooks/api/use-device-states'
import { deviceLabel, deviceStatusLabel, formatBattery } from '@/lib/devices'
import { formatMac, formatRelativeTime } from '@/lib/format'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function DeviceRow({
  device,
  latest,
  onMap
}: {
  device: DeviceResponse
  latest: DeviceLatestState | undefined
  onMap: boolean
}) {
  const pingDevice = useDevicePositionStore((state) => state.pingDevice)
  const selectDevice = useSelectionStore((state) => state.selectDevice)
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  const status = latest === undefined ? undefined : (latest.state?.status ?? null)
  const battery = latest?.state?.battery_level ?? null

  const showOnMap = () => {
    selectDevice(device.id)
    pingDevice(device.id)
  }

  return (
    <SidebarRow
      value={device.id}
      header={
        <>
          <DeviceStatusDot status={status} />
          <span className="min-w-0 flex-1 truncate font-mono">{deviceLabel(device)}</span>
          {battery === null ? null : <BatteryIndicator level={battery} />}
        </>
      }
    >
      <DetailList>
        <DetailItem label="Status">
          <DeviceStatusDot status={status} />
          {status === undefined ? null : <span aria-hidden>{deviceStatusLabel(status)}</span>}
        </DetailItem>
        <DetailItem label="Battery">{formatBattery(battery)}</DetailItem>
        <DetailItem label="Last seen">{formatRelativeTime(latest?.lastSeen)}</DetailItem>
        <DetailItem label="MAC">
          <CopyableValue value={formatMac(device.mac)} label="MAC address" />
        </DetailItem>
        {showDebugInfo ? (
          <DetailItem label="UUID">
            <CopyableValue value={device.id} label="UUID" />
          </DetailItem>
        ) : null}
      </DetailList>
      <div className="mt-2.5 flex justify-end">
        <Button type="button" variant="outline" size="sm" disabled={!onMap} onClick={showOnMap}>
          Show on map
        </Button>
      </div>
    </SidebarRow>
  )
}
