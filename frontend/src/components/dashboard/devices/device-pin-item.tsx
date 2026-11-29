import { errorMessage } from '@/api/error'
import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { DetailAction, DetailItem } from '@/components/dashboard/sidebar/sidebar-row'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { pinnedMapName } from '@/lib/devices'
import { toast } from '@/lib/toast'

function onError(error: unknown) {
  toast.error(errorMessage(error))
}

// The map a device is pinned to, with Pin or Unpin for the active map. An anchor is pinned by
// placing it, so it gets Pin only where it already has a position.
export function DevicePinItem({ device }: { device: DeviceResponse }) {
  const { map, maps } = useActiveMap()
  const { pin, unpin } = useDeviceMutations()
  const pinnedHere = map !== null && device.pinned_map_id === map.id
  const placedHere =
    map !== null && device.placements.some((placement) => placement.map_id === map.id)
  const canPin = map !== null && !pinnedHere && (device.type === DeviceType.tag || placedHere)
  const pending = pin.isPending || unpin.isPending

  return (
    <DetailItem
      label={
        <span className="flex items-baseline gap-2">
          Map
          {pinnedHere ? (
            <DetailAction
              disabled={pending}
              title={
                device.type === DeviceType.anchor ? 'Removes the anchor from this map' : undefined
              }
              onClick={() => unpin.mutate({ deviceId: device.id }, { onError })}
            >
              Unpin
            </DetailAction>
          ) : canPin ? (
            <DetailAction
              disabled={pending}
              title="Pin to this map"
              onClick={() =>
                pin.mutate({ deviceId: device.id, data: { map_id: map.id } }, { onError })
              }
            >
              Pin
            </DetailAction>
          ) : null}
        </span>
      }
    >
      <span className="truncate font-sans">
        {pinnedMapName(device, map?.id ?? null, maps.data)}
      </span>
    </DetailItem>
  )
}
