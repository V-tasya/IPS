import type {
  TagPositionResponse,
  TelemetryMessageResponse,
  UwbMeasurementResponse,
  WifiMeasurementResponse
} from '@/api/generated/model'
import { db } from '@/mocks/db/db'
import {
  mockLatestTagPosition,
  mockTagPositions,
  mockUwbMeasurements
} from '@/mocks/fixtures/positioning'
import { mockServiceMessage, mockTelemetry } from '@/mocks/fixtures/telemetry'
import { mockWifiMeasurements } from '@/mocks/fixtures/wifi-networks'

// Time series are generated when asked for, so they stay relative to now. They only exist for
// entities that are still in the database, as the backend's foreign keys would have it.

export function telemetryOf(deviceId: string): TelemetryMessageResponse[] {
  return db.devices.has(deviceId) ? mockTelemetry(deviceId) : []
}

export function serviceMessageOf(deviceId: string): TelemetryMessageResponse | null {
  return db.devices.has(deviceId) ? mockServiceMessage(deviceId) : null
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

export function wifiMeasurementsOf(networkId: string): WifiMeasurementResponse[] {
  return db.networks.has(networkId) ? mockWifiMeasurements(networkId) : []
}

export function uwbMeasurements(): UwbMeasurementResponse[] {
  return mockUwbMeasurements([...db.devices.values()])
}
