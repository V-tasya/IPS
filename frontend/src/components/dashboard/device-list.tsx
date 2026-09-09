import { SidebarSection } from '@/components/dashboard/sidebar-section'
import { Badge } from '@/components/ui/badge'

type Device = {
  id: string
  name: string
  rssi: number
}

const ANCHORS: Device[] = [
  { id: 'a1', name: 'A1', rssi: -42 },
  { id: 'a2', name: 'A2', rssi: -55 },
  { id: 'a3', name: 'A3', rssi: -61 }
]

const TAGS: Device[] = [
  { id: 't1', name: 'T1', rssi: -48 },
  { id: 't2', name: 'T2', rssi: -73 }
]

// Signal strength threshold for the "Weak" badge (mock data for now).
const WEAK_RSSI_DBM = -70

function isWeak(rssi: number) {
  return rssi <= WEAK_RSSI_DBM
}

function DeviceRow({ device }: { device: Device }) {
  const weak = isWeak(device.rssi)

  return (
    <li className="flex items-center justify-between gap-2 py-1.5">
      <span className="font-medium">{device.name}</span>
      <div className="flex items-center gap-2">
        <span className="text-muted-foreground tabular-nums">{device.rssi} dBm</span>
        <Badge variant={weak ? 'destructive' : 'secondary'}>{weak ? 'Weak' : 'Online'}</Badge>
      </div>
    </li>
  )
}

function DeviceGroup({ title, devices }: { title: string; devices: Device[] }) {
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
        <DeviceGroup title="Anchors" devices={ANCHORS} />
        <DeviceGroup title="Tags" devices={TAGS} />
      </div>
    </SidebarSection>
  )
}
