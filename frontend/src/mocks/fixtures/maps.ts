import type { MapResponse } from '@/api/generated/model'
import { CREATED_AT } from '@/mocks/fixtures/time'

export const MOCK_MAP_ID = '0198c0de-0000-7000-8000-000000000001'

// The first map matches the floor plan in mocks/assets, a house about 16.5 m wide.
export const mockMaps: MapResponse[] = [
  {
    id: MOCK_MAP_ID,
    name: 'House',
    width_m: 16.5,
    height_m: 16,
    has_image: true,
    created_at: CREATED_AT,
    updated_at: CREATED_AT
  },
  {
    id: '0198c0de-0000-7000-8000-000000000002',
    name: 'Warehouse',
    width_m: 40,
    height_m: 25,
    has_image: false,
    created_at: CREATED_AT,
    updated_at: CREATED_AT
  }
]
