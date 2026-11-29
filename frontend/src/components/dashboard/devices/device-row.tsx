import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { CopyableValue } from '@/components/dashboard/copyable-value'
import { AnchorHeightItem } from '@/components/dashboard/devices/anchor-height-item'
import { BatteryIndicator } from '@/components/dashboard/devices/battery-indicator'
import { DeviceDeleteDialog } from '@/components/dashboard/devices/device-delete-dialog'
import { DevicePinItem } from '@/components/dashboard/devices/device-pin-item'
import { DeviceStatusDot } from '@/components/dashboard/devices/device-status-dot'
import { TagHeightItem } from '@/components/dashboard/devices/tag-height-item'
import { DetailItem, DetailList, SidebarRow } from '@/components/dashboard/sidebar/sidebar-row'
import { TagWifiScan } from '@/components/dashboard/wifi/tag-wifi-scan'
import { Button } from '@/components/ui/button'
import { useActiveMap } from '@/hooks/api/use-maps'
import { deviceStatusLabel, formatBattery } from '@/lib/devices'
import { formatMac, formatRelativeTime } from '@/lib/format'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function DeviceRow({ device, onMap }: { device: DeviceResponse; onMap: boolean }) {
  const pingDevice = useDevicePositionStore((state) => state.pingDevice)
  const selectDevice = useSelectionStore((state) => state.selectDevice)
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
  const { map } = useActiveMap()
  // Saving a height also pins the anchor, so only the pinned placement is editable.
  const placement = map && device.pinned_map_id === map.id ? device.placement : null
  const status = device.state?.status ?? null
  const battery = device.state?.battery_level ?? null

  return (
    <SidebarRow
      value={device.id}
      header={
        <>
          <DeviceStatusDot status={status} />
          <span className="min-w-0 flex-1 truncate font-mono">{device.name}</span>
          {battery === null ? null : <BatteryIndicator level={battery} />}
        </>
      }
    >
      <DetailList>
        <DetailItem label="Status">
          <DeviceStatusDot status={status} />
          <span aria-hidden>{deviceStatusLabel(status)}</span>
        </DetailItem>
        <DetailItem label="Battery">{formatBattery(battery)}</DetailItem>
        <DetailItem label="Last seen">{formatRelativeTime(device.last_seen_at)}</DetailItem>
        {placement ? (
          <AnchorHeightItem deviceId={device.id} deviceName={device.name} placement={placement} />
        ) : null}
        {device.type === DeviceType.tag ? <TagHeightItem device={device} /> : null}
        <DetailItem label="MAC">
          <CopyableValue value={formatMac(device.mac)} label="MAC address" />
        </DetailItem>
        <DevicePinItem device={device} />
        {showDebugInfo ? (
          <DetailItem label="UUID">
            <CopyableValue value={device.id} label="UUID" />
          </DetailItem>
        ) : null}
      </DetailList>
      {device.type === DeviceType.tag ? <TagWifiScan device={device} /> : null}
      <div className="mt-2.5 flex items-center justify-between gap-2">
        <DeviceDeleteDialog device={device} />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!onMap}
          onClick={() => {
            selectDevice(device.id)
            pingDevice(device.id)
          }}
        >
          Show on map
        </Button>
      </div>
    </SidebarRow>
  )
}
