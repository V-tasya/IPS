import { useMemo } from 'react'

import { useGetLatestTagPositions } from '@/api/generated/maps/maps'
import { DeviceType, type DeviceResponse, type TagPositionResponse } from '@/api/generated/model'
import { useDeviceList } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useFallbackRefetchInterval } from '@/hooks/ws/use-fallback-refetch-interval'
import { useUwbEvents } from '@/hooks/ws/use-uwb-events'
import { deviceRangings, type DeviceRanging } from '@/lib/devices'
import { metersToUnit, type UnitPoint } from '@/lib/map/device-position'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'

export type MapDevice = UnitPoint & {
  device: DeviceResponse
  rangings: DeviceRanging[]
  // False for an anchor that is shown at the position it remembers on this map but is not pinned.
  // Tags are shown only while pinned to the map.
  pinned: boolean
}

export function useMapDevices(): MapDevice[] {
  const devices = useDeviceList()
  const { map } = useActiveMap()
  const moved = useDevicePositionStore((state) => state.positions)
  const mapId = map?.id ?? ''
  const refetchInterval = useFallbackRefetchInterval()
  useUwbEvents(mapId)

  const tagPositions = useGetLatestTagPositions(mapId, {
    query: { enabled: mapId !== '', refetchInterval }
  })

  return useMemo(() => {
    const positions = new Map(tagPositions.data?.map((item) => [item.device_id, item]))
    const rangings = deviceRangings(tagPositions.data ?? [], devices.data ?? [])
    const placed: MapDevice[] = []
    for (const device of devices.data ?? []) {
      const pinned = map !== null && device.pinned_map_id === map.id
      if (device.type === DeviceType.tag && !pinned) {
        continue
      }
      const point =
        (device.type === DeviceType.anchor ? moved[device.id] : undefined) ??
        reportedPoint(device, positions.get(device.id), map)
      if (point) {
        placed.push({
          device,
          rangings: rangings.get(device.id) ?? [],
          pinned,
          ...point
        })
      }
    }
    return placed
  }, [devices.data, map, moved, tagPositions.data])
}

function reportedPoint(
  device: DeviceResponse,
  tagPosition: TagPositionResponse | undefined,
  map: ReturnType<typeof useActiveMap>['map']
) {
  if (!map) {
    return null
  }

  if (device.type === DeviceType.tag) {
    return tagPosition ? metersToUnit(tagPosition, map) : null
  }

  const placement = device.placements.find((item) => item.map_id === map.id)
  return placement ? metersToUnit(placement, map) : null
}
