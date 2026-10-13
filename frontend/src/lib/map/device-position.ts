import type { MapResponse } from '@/api/generated/model'

export type UnitPoint = {
  nx: number
  ny: number
}

export function clampUnit(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function metersToUnit(
  point: { x_m: number; y_m: number },
  map: Pick<MapResponse, 'width_m' | 'height_m'>
): UnitPoint {
  return {
    nx: clampUnit(point.x_m / map.width_m),
    ny: clampUnit(point.y_m / map.height_m)
  }
}
