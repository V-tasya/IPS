import type {
  AnchorRangingResponse,
  PositioningConfigResponse,
  TagPositionResponse
} from '@/api/generated/model'
import { MOCK_DEVICE_IDS, mockDevices } from '@/mocks/fixtures/devices'
import { MOCK_MAP_ID } from '@/mocks/fixtures/maps'
import { CREATED_AT, secondsAgo } from '@/mocks/fixtures/time'
import { mockScans } from '@/mocks/fixtures/wifi-scans'

export const MOCK_CONFIG_ID = '0198c0de-0000-7000-8000-0000000000c1'

export const mockPositioningConfigs: PositioningConfigResponse[] = [
  {
    id: MOCK_CONFIG_ID,
    map_id: MOCK_MAP_ID,
    name: 'Trilateration',
    parameters: { method: 'trilateration', min_anchors: 3 },
    created_at: CREATED_AT,
    updated_at: CREATED_AT
  }
]
const TRACK = { x_m: 8, y_m: 8.5, radius_m: 1.2 }
const LAP_MS = 30_000
const LAST_SEEN_SECONDS = 2

// Ranging to every placed anchor from the tag's position. The last anchor gets a weak first path, so
// the debug view shows a non-line-of-sight reading.
function anchorRangings(x_m: number, y_m: number): AnchorRangingResponse[] {
  const placed = mockDevices.filter((device) => device.placement !== null)
  return placed.map((device, index) => {
    const distance = Math.hypot(
      (device.placement?.x_m ?? 0) - x_m,
      (device.placement?.y_m ?? 0) - y_m
    )
    const rssi = -78 - distance * 0.8
    return {
      anchor_device_id: device.id,
      distance_m: distance,
      rssi_dbm: rssi,
      fpp_dbm: rssi - (index === placed.length - 1 ? 9 : 2)
    }
  })
}

function position(
  id: string,
  telemetryMessageId: string,
  x_m: number,
  y_m: number,
  measuredAt: string
): TagPositionResponse {
  return {
    id,
    device_id: MOCK_DEVICE_IDS.tag1,
    telemetry_message_id: telemetryMessageId,
    map_id: MOCK_MAP_ID,
    positioning_config_id: MOCK_CONFIG_ID,
    measured_at: measuredAt,
    x_m,
    y_m,
    anchors: anchorRangings(x_m, y_m),
    created_at: measuredAt,
    updated_at: measuredAt
  }
}

// The newest position walks a circle, so the tag marker moves between requests.
export function mockLatestTagPosition(mapId: string, deviceId: string): TagPositionResponse | null {
  if (mapId !== MOCK_MAP_ID || deviceId !== MOCK_DEVICE_IDS.tag1) {
    return null
  }

  const angle = ((Date.now() % LAP_MS) / LAP_MS) * 2 * Math.PI
  return position(
    '0198c0de-0002-7000-8000-0000000000b1',
    '0198c0de-0001-7000-8000-00b100000000',
    TRACK.x_m + Math.cos(angle) * TRACK.radius_m,
    TRACK.y_m + Math.sin(angle) * TRACK.radius_m,
    secondsAgo(LAST_SEEN_SECONDS)
  )
}

// The newest position, then the ones where the Wi-Fi scans were taken.
export function mockTagPositions(mapId: string, deviceId: string | null): TagPositionResponse[] {
  const latest = mockLatestTagPosition(mapId, deviceId ?? MOCK_DEVICE_IDS.tag1)
  if (latest === null) {
    return []
  }

  return [
    latest,
    ...mockScans.map((scan, index) =>
      position(
        `0198c0de-0002-7000-8000-${String(index).padStart(12, '0')}`,
        scan.telemetryMessageId,
        scan.x_m,
        scan.y_m,
        secondsAgo(scan.secondsAgo)
      )
    )
  ]
}
