import type {
  TagPositionResponse,
  TelemetryMessageResponse,
  UwbMeasurementResponse,
  WifiMeasurementResponse
} from '@/api/generated/model'
import { db } from '@/mocks/db/db'
import { mockTagPositions, mockUwbMeasurements } from '@/mocks/fixtures/positioning'
import { mockTelemetry } from '@/mocks/fixtures/telemetry'
import { mockWifiMeasurements } from '@/mocks/fixtures/wifi-networks'

// Time series are generated when asked for, so they stay relative to now. They only exist for
// entities that are still in the database, as the backend's foreign keys would have it.

export function telemetryOf(deviceId: string): TelemetryMessageResponse[] {
  return db.devices.has(deviceId) ? mockTelemetry(deviceId) : []
}

export function tagPositionsOf(mapId: string, deviceId: string | null): TagPositionResponse[] {
  const tagIds = new Set(
    [...db.devices.values()].filter((device) => device.type === 'tag').map((device) => device.id)
  )
  if (!db.maps.has(mapId) || (deviceId !== null && !tagIds.has(deviceId))) {
    return []
  }

  return tagIds.size === 0 ? [] : mockTagPositions(mapId, deviceId)
}

export function wifiMeasurementsOf(networkId: string): WifiMeasurementResponse[] {
  return db.networks.has(networkId) ? mockWifiMeasurements(networkId) : []
}

export function uwbMeasurements(): UwbMeasurementResponse[] {
  return mockUwbMeasurements([...db.devices.values()])
}
