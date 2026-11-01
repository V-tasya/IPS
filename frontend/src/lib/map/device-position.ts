import type { MapResponse } from '@/api/generated/model'
import { clamp01 } from '@/lib/math'

export type UnitPoint = {
  nx: number
  ny: number
}

// A map without a scale has no size in meters, so nothing can be placed on it.
export function metersToUnit(
  point: { x_m: number; y_m: number },
  map: Pick<MapResponse, 'width_m' | 'height_m'>
): UnitPoint | null {
  if (map.width_m === null || map.height_m === null) {
    return null
  }

  return {
    nx: clamp01(point.x_m / map.width_m),
    ny: clamp01(point.y_m / map.height_m)
  }
}

export function unitToMeters(point: UnitPoint, map: Pick<MapResponse, 'width_m' | 'height_m'>) {
  if (map.width_m === null || map.height_m === null) {
    return null
  }

  return { x_m: point.nx * map.width_m, y_m: point.ny * map.height_m }
}
