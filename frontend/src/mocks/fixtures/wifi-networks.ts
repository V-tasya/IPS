import type {
  WifiMeasurementResponse,
  WifiNetworkResponse,
  WifiScanResponse
} from '@/api/generated/model'
import { MOCK_DEVICE_IDS } from '@/mocks/fixtures/devices'
import { CREATED_AT, secondsAgo } from '@/mocks/fixtures/time'
import { mockScans, type MockScan } from '@/mocks/fixtures/wifi-scans'

type AccessPoint = {
  network: WifiNetworkResponse
  x_m: number
  y_m: number
  // RSSI one meter away.
  power_dbm: number
}

const PATH_LOSS_EXPONENT = 4
// A scan does not report an access point weaker than this.
const NOISE_FLOOR_DBM = -76

function accessPoint(
  suffix: string,
  ssid: string,
  channel: number,
  x_m: number,
  y_m: number,
  power_dbm: number
): AccessPoint {
  return {
    network: {
      id: `0198c0de-0000-7000-8000-0000000000${suffix}`,
      mac: `58:8b:f3:41:7c:${suffix}`,
      ssid,
      channel,
      created_at: CREATED_AT,
      updated_at: CREATED_AT
    },
    x_m,
    y_m,
    power_dbm
  }
}

const ACCESS_POINTS: AccessPoint[] = [
  accessPoint('d1', 'eduroam', 1, 3, 4, -32),
  accessPoint('d2', 'eduroam', 6, 13, 12, -32),
  accessPoint('d3', 'IPS-Lab', 4, 6, 11.5, -30),
  accessPoint('d4', 'PWR-WiFi', 11, 14.5, 2.5, -38)
]

export const mockWifiNetworks: WifiNetworkResponse[] = ACCESS_POINTS.map((item) => item.network)

function rssiAt(source: AccessPoint, scan: Pick<MockScan, 'x_m' | 'y_m'>) {
  const distance = Math.max(1, Math.hypot(scan.x_m - source.x_m, scan.y_m - source.y_m))
  const rssi = source.power_dbm - 10 * PATH_LOSS_EXPONENT * Math.log10(distance)
  return rssi < NOISE_FLOOR_DBM ? null : Math.round(rssi * 10) / 10
}

export function mockWifiMeasurements(networkId: string, at: number): WifiMeasurementResponse[] {
  const source = ACCESS_POINTS.find((item) => item.network.id === networkId)
  if (!source) {
    return []
  }

  return mockScans.flatMap((scan, index) => {
    const rssi = rssiAt(source, scan)
    if (rssi === null) {
      return []
    }

    const measuredAt = secondsAgo(scan.secondsAgo, at)
    return {
      id: `0198c0de-0003-7000-8000-${networkId.slice(-4)}${String(index).padStart(8, '0')}`,
      telemetry_message_id: scan.telemetryMessageId,
      wifi_network_id: networkId,
      measured_at: measuredAt,
      rssi_dbm: rssi,
      created_at: measuredAt,
      updated_at: measuredAt
    }
  })
}

export function mockWifiScans(networkIds: Set<string>): WifiScanResponse[] {
  const sources = ACCESS_POINTS.filter((item) => networkIds.has(item.network.id))

  return mockScans.flatMap((scan) => {
    const readings = sources.flatMap((source) => {
      const rssi = rssiAt(source, scan)
      return rssi === null ? [] : { wifi_network_id: source.network.id, rssi_dbm: rssi }
    })

    return readings.length === 0
      ? []
      : {
          id: scan.telemetryMessageId,
          device_id: MOCK_DEVICE_IDS.tag1,
          measured_at: secondsAgo(scan.secondsAgo),
          x_m: scan.x_m,
          y_m: scan.y_m,
          readings
        }
  })
}

// A scan of a tag standing at this point now, as the `wifi_scan` event carries it. Each scan
// reads a little differently, like a real one.
export function mockWifiScanAt(
  networkIds: Set<string>,
  point: Pick<MockScan, 'x_m' | 'y_m'>
): WifiNetworkResponse[] {
  const measuredAt = new Date().toISOString()

  return ACCESS_POINTS.flatMap((source) => {
    const rssi = networkIds.has(source.network.id) ? rssiAt(source, point) : null
    if (rssi === null) {
      return []
    }

    const noisy = Math.round((rssi + (Math.random() - 0.5) * 4) * 10) / 10
    return { ...source.network, last_measurement: { rssi_dbm: noisy, measured_at: measuredAt } }
  })
}
