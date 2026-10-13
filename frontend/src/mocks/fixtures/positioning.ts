import type { TagPositionResponse } from '@/api/generated/model'
import { MOCK_DEVICE_IDS } from '@/mocks/fixtures/devices'
import { MOCK_MAP_ID } from '@/mocks/fixtures/maps'
import { secondsAgo } from '@/mocks/fixtures/time'
import { mockScans } from '@/mocks/fixtures/wifi-scans'

const MOCK_CONFIG_ID = '0198c0de-0000-7000-8000-0000000000c1'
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

// The newest position walks a circle, so the tag marker moves between requests. The older ones
// are where the Wi-Fi scans were taken.
export function mockTagPositions(mapId: string, deviceId: string | null): TagPositionResponse[] {
  if (mapId !== MOCK_MAP_ID || (deviceId !== null && deviceId !== MOCK_DEVICE_IDS.tag1)) {
    return []
  }

  const angle = ((Date.now() % LAP_MS) / LAP_MS) * 2 * Math.PI
  return [
    position(
      '0198c0de-0002-7000-8000-0000000000b1',
      '0198c0de-0001-7000-8000-00b100000000',
      TRACK.x_m + Math.cos(angle) * TRACK.radius_m,
      TRACK.y_m + Math.sin(angle) * TRACK.radius_m,
      secondsAgo(LAST_SEEN_SECONDS)
    ),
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
