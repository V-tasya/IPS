import { Anchor, Tag } from 'lucide-react'
import { useMemo } from 'react'

import { DeviceType } from '@/api/generated/model'
import { DeviceRow } from '@/components/dashboard/devices/device-row'
import { SidebarListState } from '@/components/dashboard/sidebar/sidebar-list-state'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Accordion } from '@/components/ui/accordion'
import { useDeviceStates } from '@/hooks/api/use-device-states'
import { useDeviceList } from '@/hooks/api/use-devices'
import { useMapDevices } from '@/hooks/map/use-map-devices'
import { useSidebarStore } from '@/stores/ui/sidebar-store'

const GROUPS = [
  {
    id: 'anchors',
    type: DeviceType.anchor,
    title: 'Anchors',
    icon: Anchor,
    empty: 'No anchors yet.'
  },
  { id: 'tags', type: DeviceType.tag, title: 'Tags', icon: Tag, empty: 'No tags yet.' }
] as const

export function DeviceList() {
  const devices = useDeviceList()
  const openRows = useSidebarStore((state) => state.rows)
  const setOpenRow = useSidebarStore((state) => state.setOpenRow)
  const deviceIds = useMemo(() => (devices.data ?? []).map((device) => device.id), [devices.data])
  const states = useDeviceStates(deviceIds)
  const mapDevices = useMapDevices()
  const onMapIds = useMemo(() => new Set(mapDevices.map((item) => item.device.id)), [mapDevices])

  return GROUPS.map((group) => {
    const groupDevices = devices.data?.filter((device) => device.type === group.type)

    return (
      <SidebarSection key={group.id} id={group.id} title={group.title} icon={group.icon}>
        <SidebarListState
          items={groupDevices}
          error={devices.error}
          errorTitle="Could not load devices"
          empty={group.empty}
          onRetry={() => void devices.refetch()}
        >
          <Accordion
            type="single"
            collapsible
            className="-mx-2 w-auto"
            value={openRows[group.id] ?? ''}
            onValueChange={(deviceId) => setOpenRow(group.id, deviceId)}
          >
            {groupDevices?.map((device) => (
              <DeviceRow
                key={device.id}
                device={device}
                latest={states[device.id]}
                onMap={onMapIds.has(device.id)}
              />
            ))}
          </Accordion>
        </SidebarListState>
      </SidebarSection>
    )
  })
}
