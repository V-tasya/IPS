import type {
  DeviceResponse,
  TagPositionResponse,
  TelemetryMessageResponse,
  WifiMeasurementResponse,
  WifiNetworkResponse,
  WifiScanResponse
} from '@/api/generated/model'
import { db } from '@/mocks/db/db'
import { MOCK_MAP_HEIGHT_M, MOCK_MAP_ID, MOCK_MAP_WIDTH_M } from '@/mocks/fixtures/maps'
import { mockLatestTagPosition, mockTagPositions } from '@/mocks/fixtures/positioning'
import { mockServiceMessage, mockTelemetry } from '@/mocks/fixtures/telemetry'
import { mockWifiMeasurements, mockWifiScanAt, mockWifiScans } from '@/mocks/fixtures/wifi-networks'

// Time series are generated when asked for, so they stay relative to now. They only exist for
// entities that are still in the database, as the backend's foreign keys would have it.

export function telemetryOf(deviceId: string): TelemetryMessageResponse[] {
  return db.devices.has(deviceId) ? mockTelemetry(deviceId) : []
}

export function serviceMessageOf(deviceId: string): TelemetryMessageResponse | null {
  return db.devices.has(deviceId) ? mockServiceMessage(deviceId) : null
}

// The backend reads the state and when the device was last seen from its telemetry.
export function withDeviceState(device: DeviceResponse): DeviceResponse {
  const messages = telemetryOf(device.id)
  const service = messages.find((message) => message.state !== null)

  return {
    ...device,
    state: service?.state ? { ...service.state, reported_at: service.reported_at } : null,
    last_seen_at: messages.at(0)?.reported_at ?? null
  }
}

function tagIds() {
  return [...db.devices.values()].filter((device) => device.type === 'tag').map(({ id }) => id)
}

// The newest position of every tag on the map.
export function latestTagPositionsOf(mapId: string): TagPositionResponse[] {
  if (!db.maps.has(mapId)) {
    return []
  }

  return tagIds().flatMap((tagId) => mockLatestTagPosition(mapId, tagId) ?? [])
}

export function tagPositionsOf(mapId: string, deviceId: string | null): TagPositionResponse[] {
  const tags = new Set(tagIds())
  if (!db.maps.has(mapId) || (deviceId !== null && !tags.has(deviceId))) {
    return []
  }

  return tags.size === 0 ? [] : mockTagPositions(mapId, deviceId)
}

export function wifiMeasurementsOf(networkId: string, at = Date.now()): WifiMeasurementResponse[] {
  return db.networks.has(networkId) ? mockWifiMeasurements(networkId, at) : []
}

export function withLastMeasurement(
  network: WifiNetworkResponse,
  at = Date.now()
): WifiNetworkResponse {
  const latest = wifiMeasurementsOf(network.id, at).at(0)

  return {
    ...network,
    last_measurement: latest ? { rssi_dbm: latest.rssi_dbm, measured_at: latest.measured_at } : null
  }
}

// All the scans are on the first map. With a map, only the networks measured on it are listed.
export function wifiNetworksOf(mapId: string | null): WifiNetworkResponse[] {
  const at = Date.now()
  const networks = [...db.networks.values()].map((network) => withLastMeasurement(network, at))
  if (mapId === null) {
    return networks
  }

  return mapId === MOCK_MAP_ID ? networks.filter((network) => network.last_measurement) : []
}

export function wifiScansOf(mapId: string): WifiScanResponse[] {
  const taken = db.wifiScans.get(mapId) ?? []
  const scans =
    mapId === MOCK_MAP_ID ? [...taken, ...mockWifiScans(new Set(db.networks.keys()))] : taken
  return scans.filter((scan) => !db.deletedWifiScans.has(scan.id))
}

// A `uwb-scan` of every tag on the map, where it stands now, saved as the backend saves it.
export function takeWifiScans(mapId: string): WifiScanResponse[] {
  const networkIds = new Set(db.networks.keys())
  const scans = latestTagPositionsOf(mapId).flatMap((position): WifiScanResponse[] => {
    const readings = mockWifiScanAt(networkIds, position).flatMap((network) =>
      network.last_measurement
        ? { wifi_network_id: network.id, rssi_dbm: network.last_measurement.rssi_dbm }
        : []
    )
    return readings.length === 0
      ? []
      : [
          {
            id: crypto.randomUUID(),
            device_id: position.device_id,
            measured_at: new Date().toISOString(),
            x_m: position.x_m,
            y_m: position.y_m,
            readings
          }
        ]
  })

  if (scans.length > 0) {
    db.wifiScans.set(mapId, [...scans, ...(db.wifiScans.get(mapId) ?? [])])
  }
  return scans
}

// What a tag reports when asked to scan: the networks around its newest position, or around the
// middle of the first map when it has none.
export function wifiScanOf(deviceId: string): WifiNetworkResponse[] {
  const position = mockLatestTagPosition(MOCK_MAP_ID, deviceId) ?? {
    x_m: MOCK_MAP_WIDTH_M / 2,
    y_m: MOCK_MAP_HEIGHT_M / 2
  }
  return mockWifiScanAt(new Set(db.networks.keys()), position)
}
