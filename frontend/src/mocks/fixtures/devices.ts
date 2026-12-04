import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { MOCK_MAP_ID } from '@/mocks/fixtures/maps'
import { CREATED_AT } from '@/mocks/fixtures/time'

export const MOCK_DEVICE_IDS = {
  anchor1: '0198c0de-0000-7000-8000-0000000000a1',
  anchor2: '0198c0de-0000-7000-8000-0000000000a2',
  anchor3: '0198c0de-0000-7000-8000-0000000000a3',
  tag1: '0198c0de-0000-7000-8000-0000000000b1'
} as const

function anchor(id: string, mac: string, name: string, x_m: number, y_m: number): DeviceResponse {
  const placement = { map_id: MOCK_MAP_ID, x_m, y_m, z_m: 2.4, updated_at: CREATED_AT }
  return {
    id,
    mac,
    name,
    type: DeviceType.anchor,
    height_m: 0,
    pinned_map_id: MOCK_MAP_ID,
    placement,
    placements: [placement],
    state: null,
    last_seen_at: null,
    created_at: CREATED_AT
  }
}

export const mockDevices: DeviceResponse[] = [
  anchor(MOCK_DEVICE_IDS.anchor1, 'a4:cf:12:9b:00:a1', 'A1', 3.5, 3.5),
  anchor(MOCK_DEVICE_IDS.anchor2, 'a4:cf:12:9b:00:a2', 'A2', 13.5, 3),
  anchor(MOCK_DEVICE_IDS.anchor3, 'a4:cf:12:9b:00:a3', 'A3', 12.5, 12.5),
  {
    id: MOCK_DEVICE_IDS.tag1,
    mac: 'a4:cf:12:9b:00:b1',
    name: 'T1',
    type: DeviceType.tag,
    height_m: 0,
    pinned_map_id: MOCK_MAP_ID,
    placement: null,
    placements: [],
    state: null,
    last_seen_at: null,
    created_at: CREATED_AT
  }
]
