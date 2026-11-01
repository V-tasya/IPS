import type { MapResponse } from '@/api/generated/model'
import { CREATED_AT } from '@/mocks/fixtures/time'

export const MOCK_MAP_ID = '0198c0de-0000-7000-8000-000000000001'

// The floor plan in mocks/assets, a house about 16.5 m wide.
const IMAGE_WIDTH_PX = 2490
const IMAGE_HEIGHT_PX = 2420
const METERS_PER_PIXEL = 16.5 / IMAGE_WIDTH_PX

export const MOCK_MAP_WIDTH_M = IMAGE_WIDTH_PX * METERS_PER_PIXEL
export const MOCK_MAP_HEIGHT_M = IMAGE_HEIGHT_PX * METERS_PER_PIXEL

// The backend computes the size in meters from the scale.
export function withMapSize(map: Omit<MapResponse, 'width_m' | 'height_m'>): MapResponse {
  const scale = map.meters_per_pixel ?? null
  return {
    ...map,
    width_m: scale === null ? null : map.image_width_px * scale,
    height_m: scale === null ? null : map.image_height_px * scale
  }
}

// The second map shares the floor plan and has no scale yet.
export const mockMaps: MapResponse[] = [
  withMapSize({
    id: MOCK_MAP_ID,
    name: 'House',
    image_width_px: IMAGE_WIDTH_PX,
    image_height_px: IMAGE_HEIGHT_PX,
    meters_per_pixel: METERS_PER_PIXEL,
    created_at: CREATED_AT,
    updated_at: CREATED_AT
  }),
  withMapSize({
    id: '0198c0de-0000-7000-8000-000000000002',
    name: 'Warehouse',
    image_width_px: IMAGE_WIDTH_PX,
    image_height_px: IMAGE_HEIGHT_PX,
    meters_per_pixel: null,
    created_at: CREATED_AT,
    updated_at: CREATED_AT
  })
]
