import type { MapResponse } from '@/api/generated/model'
import { clamp01 } from '@/lib/math'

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
