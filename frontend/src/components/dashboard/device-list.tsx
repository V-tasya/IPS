import { useEffect, useRef } from 'react'

import { SidebarSection } from '@/components/dashboard/sidebar-section'
import { Button } from '@/components/ui/button'
import { devicesByKind, type MapDevice } from '@/lib/map/devices'
import { cn } from '@/lib/utils'
import { useDeviceSelectionStore } from '@/stores/ui/device-selection-store'

function DeviceRow({ device }: { device: MapDevice }) {
  const rowRef = useRef<HTMLLIElement>(null)
  const selectedId = useDeviceSelectionStore((state) => state.selectedId)
  const pingDevice = useDeviceSelectionStore((state) => state.pingDevice)
  const selected = selectedId === device.id

  useEffect(() => {
    if (selected) {
      rowRef.current?.scrollIntoView({ block: 'nearest' })
    }
  }, [selected])

  return (
    <li
      ref={rowRef}
      id={`device-row-${device.id}`}
      className={cn('flex h-9 items-center gap-2 rounded-md px-2', selected && 'bg-muted')}
    >
      <span className="min-w-0 flex-1 font-medium">{device.name}</span>
      <Button type="button" variant="ghost" size="xs" onClick={() => pingDevice(device.id)}>
        Ping
      </Button>
    </li>
  )
}

function DeviceGroup({ title, devices }: { title: string; devices: MapDevice[] }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</p>
      <ul>
        {devices.map((device) => (
          <DeviceRow key={device.id} device={device} />
        ))}
      </ul>
    </div>
  )
}

export function DeviceList() {
  return (
    <SidebarSection title="Devices">
      <div className="space-y-4">
        <DeviceGroup title="Anchors" devices={devicesByKind('anchor')} />
        <DeviceGroup title="Tags" devices={devicesByKind('tag')} />
      </div>
    </SidebarSection>
  )
}
