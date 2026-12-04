import { errorMessage } from '@/api/error'
import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { DetailAction, DetailItem } from '@/components/dashboard/sidebar/sidebar-row'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { pinnedMapName } from '@/lib/devices'
import { randomSpotOnMap } from '@/lib/map/device-position'
import { toast } from '@/lib/toast'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'

function onError(error: unknown) {
  toast.error(errorMessage(error))
}

// The map a device is pinned to, with Pin or Unpin for the active map. Pin pings the marker. An
// anchor without a position on the map is placed at a random spot, which needs a scale.
export function DevicePinItem({ device }: { device: DeviceResponse }) {
  const { map, maps } = useActiveMap()
  const { pin, unpin, setPlacement } = useDeviceMutations()
  const pingDevice = useDevicePositionStore((state) => state.pingDevice)
  const pinnedHere = map !== null && device.pinned_map_id === map.id
  const placedHere =
    map !== null && device.placements.some((placement) => placement.map_id === map.id)
  const needsSpot = device.type === DeviceType.anchor && !placedHere
  const scaled = map !== null && map.width_m !== null && map.height_m !== null
  const pending = pin.isPending || unpin.isPending || setPlacement.isPending
  const onPinned = () => pingDevice(device.id)

  const onPin = () => {
    if (!map) {
      return
    }
    if (!needsSpot) {
      pin.mutate(
        { deviceId: device.id, data: { map_id: map.id } },
        { onError, onSuccess: onPinned }
      )
      return
    }
    if (map.width_m !== null && map.height_m !== null) {
      setPlacement.mutate(
        {
          deviceId: device.id,
          mapId: map.id,
          data: randomSpotOnMap({ width_m: map.width_m, height_m: map.height_m })
        },
        { onError, onSuccess: onPinned }
      )
    }
  }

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
          ) : map ? (
            <DetailAction
              tone="success"
              disabled={pending || (needsSpot && !scaled)}
              title={
                needsSpot && !scaled ? 'Set the map scale to place the anchor' : 'Pin to this map'
              }
              onClick={onPin}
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
