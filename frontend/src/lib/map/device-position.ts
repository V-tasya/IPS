import type { ListTagPositionsParams, MapResponse } from '@/api/generated/model'
import { clamp01 } from '@/lib/math'

// The query of a tag's newest position. Its REST answer and the WebSocket events share the key.
export function latestTagPositionParams(mapId: string, tagId: string): ListTagPositionsParams {
  return { map_id: mapId, device_id: tagId, limit: 1 }
}

export type UnitPoint = {
  nx: number
  ny: number
}

export function metersToUnit(
  point: { x_m: number; y_m: number },
  map: Pick<MapResponse, 'width_m' | 'height_m'>
): UnitPoint {
  return {
    nx: clamp01(point.x_m / map.width_m),
    ny: clamp01(point.y_m / map.height_m)
  }
}
