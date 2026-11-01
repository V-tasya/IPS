import { Move } from 'lucide-react'

import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { DeviceStatusDot } from '@/components/dashboard/devices/device-status-dot'
import { DetailItem, DetailList } from '@/components/dashboard/sidebar/sidebar-row'
import { deviceStatusLabel, formatBattery } from '@/lib/devices'
import { formatMac, formatRelativeTime } from '@/lib/format'

const TYPE_LABELS: Record<DeviceType, string> = {
  [DeviceType.anchor]: 'Anchor',
  [DeviceType.tag]: 'Tag'
}

export function DeviceInfo({ device }: { device: DeviceResponse }) {
  const status = device.state?.status ?? null

  return (
    <>
      <p className="mb-1.5 flex items-baseline justify-between gap-4 text-sm font-medium">
        <span className="font-mono">{device.name}</span>
        <span className="text-xs font-normal text-muted-foreground">
          {TYPE_LABELS[device.type]}
        </span>
      </p>
      <DetailList>
        <DetailItem label="Status">
          <DeviceStatusDot status={status} />
          <span aria-hidden>{deviceStatusLabel(status)}</span>
        </DetailItem>
        <DetailItem label="Battery">{formatBattery(device.state?.battery_level)}</DetailItem>
        <DetailItem label="Last seen">{formatRelativeTime(device.last_seen_at)}</DetailItem>
        <DetailItem label="MAC">{formatMac(device.mac)}</DetailItem>
      </DetailList>
      {device.type === DeviceType.anchor ? (
        <p className="mt-1.5 flex items-center gap-1 border-t pt-1.5 text-muted-foreground">
          <Move aria-hidden className="size-3" />
          Drag to move
        </p>
      ) : null}
    </>
  )
}
