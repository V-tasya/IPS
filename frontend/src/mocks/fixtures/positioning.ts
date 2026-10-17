import type {
  DeviceResponse,
  PositioningConfigResponse,
  TagPositionResponse,
  UwbMeasurementResponse
} from '@/api/generated/model'
import { MOCK_DEVICE_IDS } from '@/mocks/fixtures/devices'
import { MOCK_MAP_ID } from '@/mocks/fixtures/maps'
import { CREATED_AT, secondsAgo } from '@/mocks/fixtures/time'
import { mockScans } from '@/mocks/fixtures/wifi-scans'

export const MOCK_CONFIG_ID = '0198c0de-0000-7000-8000-0000000000c1'
// UWB ranging: signal one meter away and how fast it falls with distance.
const UWB_POWER_DBM = -60
const UWB_PATH_LOSS_EXPONENT = 2
const UWB_FIRST_PATH_LOSS_DB = 3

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
const LAP_MS = 60_000
const LAST_SEEN_SECONDS = 2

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

// Each scan of the tag ranged every anchor placed on the map.
export function mockUwbMeasurements(anchors: DeviceResponse[]): UwbMeasurementResponse[] {
  const placed = anchors.filter((anchor) => anchor.placement?.map_id === MOCK_MAP_ID)
  return mockScans.flatMap((scan, scanIndex) => {
    const measuredAt = secondsAgo(scan.secondsAgo)
    return placed.flatMap((anchor, anchorIndex) => {
      const placement = anchor.placement
      if (!placement) {
        return []
      }

      const distance = Math.max(0.1, Math.hypot(scan.x_m - placement.x_m, scan.y_m - placement.y_m))
      const rssi = UWB_POWER_DBM - 10 * UWB_PATH_LOSS_EXPONENT * Math.log10(Math.max(1, distance))
      return {
        id: `0198c0de-0005-7000-8000-${String(scanIndex * 10 + anchorIndex).padStart(12, '0')}`,
        telemetry_message_id: scan.telemetryMessageId,
        anchor_device_id: anchor.id,
        measured_at: measuredAt,
        distance_m: Math.round(distance * 100) / 100,
        rssi_dbm: Math.round(rssi * 10) / 10,
        fpp_dbm: Math.round((rssi - UWB_FIRST_PATH_LOSS_DB) * 10) / 10,
        created_at: measuredAt,
        updated_at: measuredAt
      }
    })
  })
}
