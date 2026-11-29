import { Move } from 'lucide-react'

import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { AnchorHeightItem } from '@/components/dashboard/devices/anchor-height-item'
import { DevicePinButton } from '@/components/dashboard/devices/device-pin-button'
import { DeviceStatusDot } from '@/components/dashboard/devices/device-status-dot'
import { TagHeightItem } from '@/components/dashboard/devices/tag-height-item'
import { DetailItem, DetailList } from '@/components/dashboard/sidebar/sidebar-row'
import {
  deviceStatusLabel,
  formatBattery,
  NLOS_THRESHOLD_DB,
  type DeviceRanging
} from '@/lib/devices'
import { formatMac, formatRelativeTime } from '@/lib/format'
import { useSettingsStore } from '@/stores/ui/settings-store'

const TYPE_LABELS: Record<DeviceType, string> = {
  [DeviceType.anchor]: 'Anchor',
  [DeviceType.tag]: 'Tag'
}

export function DeviceInfo({
  device,
  rangings,
  pinned
}: {
  device: DeviceResponse
  rangings: DeviceRanging[]
  pinned: boolean
}) {
  const showDebugInfo = useSettingsStore((state) => state.showDebugInfo)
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
        {pinned && device.placement ? (
          <AnchorHeightItem
            deviceId={device.id}
            deviceName={device.name}
            placement={device.placement}
          />
        ) : null}
        {device.type === DeviceType.tag ? <TagHeightItem device={device} /> : null}
        <DetailItem label="MAC">{formatMac(device.mac)}</DetailItem>
      </DetailList>
      {showDebugInfo && rangings.length > 0 ? (
        <RangingTable
          rangings={rangings}
          peerLabel={device.type === DeviceType.tag ? 'Anchor' : 'Tag'}
        />
      ) : null}
      {pinned ? null : (
        <div className="pointer-events-auto mt-1.5 flex flex-col gap-1.5 border-t pt-1.5">
          <p className="text-muted-foreground">Not pinned here. Its position is remembered.</p>
          <DevicePinButton device={device} />
        </div>
      )}
      {device.type === DeviceType.anchor ? (
        <p className="mt-1.5 flex items-center gap-1 border-t pt-1.5 text-muted-foreground">
          <Move aria-hidden className="size-3" />
          Drag to move
        </p>
      ) : null}
    </>
  )
}

function RangingTable({ rangings, peerLabel }: { rangings: DeviceRanging[]; peerLabel: string }) {
  return (
    <table className="mt-1.5 w-full border-t pt-1.5 text-xs tabular-nums">
      <caption className="sr-only">Latest UWB ranging</caption>
      <thead className="text-muted-foreground">
        <tr>
          <th className="pt-1.5 pr-2 text-left font-normal">{peerLabel}</th>
          <th className="pt-1.5 pl-2 text-right font-normal">m</th>
          <th className="pt-1.5 pl-2 text-right font-normal">RSSI</th>
          <th className="pt-1.5 pl-2 text-right font-normal">FPP</th>
          <th className="pt-1.5 pl-2 text-right font-normal" title="RSSI minus FPP">
            Δ
          </th>
        </tr>
      </thead>
      <tbody className="font-mono">
        {rangings.map((ranging) => {
          const gap = ranging.rssiDbm - ranging.fppDbm
          const nlos = gap > NLOS_THRESHOLD_DB
          return (
            <tr key={ranging.peerId}>
              <td className="max-w-20 truncate pr-2">{ranging.peerName}</td>
              <td className="pl-2 text-right">{ranging.distanceM.toFixed(2)}</td>
              <td className="pl-2 text-right">{Math.round(ranging.rssiDbm)}</td>
              <td className="pl-2 text-right">{Math.round(ranging.fppDbm)}</td>
              <td
                className={nlos ? 'pl-2 text-right text-destructive' : 'pl-2 text-right'}
                title={nlos ? 'Likely non-line-of-sight' : undefined}
              >
                {gap.toFixed(1)}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
