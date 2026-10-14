import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import { DeviceType, type DeviceResponse, type TagPositionResponse } from '@/api/generated/model'
import { getListTagPositionsQueryOptions } from '@/api/generated/positioning/positioning'
import { useDeviceList } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { metersToUnit, type UnitPoint } from '@/lib/map/device-position'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'

export type MapDevice = UnitPoint & {
  device: DeviceResponse
}

const TAG_POSITION_REFETCH_MS = 5_000

function latestPosition(positions: TagPositionResponse[]) {
  return positions[0] ?? null
}

export function useMapDevices(): MapDevice[] {
  const devices = useDeviceList()
  const { map } = useActiveMap()
  const moved = useDevicePositionStore((state) => state.positions)
  const mapId = map?.id ?? ''

  const tagIds = useMemo(
    () =>
      (devices.data ?? [])
        .filter((device) => device.type === DeviceType.tag)
        .map((device) => device.id),
    [devices.data]
  )
  const tagPositions = useQueries({
    queries: tagIds.map((tagId) =>
      getListTagPositionsQueryOptions(
        { map_id: mapId, device_id: tagId, limit: 1 },
        {
          query: {
            enabled: mapId !== '',
            select: latestPosition,
            refetchInterval: TAG_POSITION_REFETCH_MS
          }
        }
      )
    ),
    combine: (results): Record<string, TagPositionResponse | null | undefined> =>
      Object.fromEntries(results.map((result, index) => [tagIds[index], result.data]))
  })

  return useMemo(() => {
    const placed: MapDevice[] = []
    for (const device of devices.data ?? []) {
      const point =
        (device.type === DeviceType.anchor ? moved[device.id] : undefined) ??
        reportedPoint(device, tagPositions[device.id], map)
      if (point) {
        placed.push({ device, ...point })
      }
    }
    return placed
  }, [devices.data, map, moved, tagPositions])
}

function reportedPoint(
  device: DeviceResponse,
  tagPosition: TagPositionResponse | null | undefined,
  map: ReturnType<typeof useActiveMap>['map']
) {
  if (!map) {
    return null
  }

  if (device.type === DeviceType.tag) {
    return tagPosition ? metersToUnit(tagPosition, map) : null
  }

  return device.placement?.map_id === map.id ? metersToUnit(device.placement, map) : null
}
