import {
  DeviceType,
  type DeviceResponse,
  type MapResponse,
  type PositioningConfigResponse,
  type WifiNetworkResponse,
  type WifiScanResponse
} from '@/api/generated/model'

// A floor plan image: the bundled one of the seed, or one uploaded through the mock API.
export type MockImage =
  | { kind: 'asset'; url: string }
  | { kind: 'upload'; data: ArrayBuffer; mediaType: string }

export type MockDb = {
  maps: Map<string, MapResponse>
  images: Map<string, MockImage>
  configs: Map<string, PositioningConfigResponse>
  devices: Map<string, DeviceResponse>
  networks: Map<string, WifiNetworkResponse>
  // The networks each tag is told to scan, by device id. No entry means no filter.
  scanConfigs: Map<string, string[]>
  // Scans with a position the tags sent since the page was loaded, by map id, newest first.
  wifiScans: Map<string, WifiScanResponse[]>
  // Ids of the scans deleted since the page was loaded, the seeded ones among them.
  deletedWifiScans: Set<string>
}

// The entities of the mock API. Writes change them until the page is reloaded.
export const db: MockDb = {
  maps: new Map(),
  images: new Map(),
  configs: new Map(),
  devices: new Map(),
  networks: new Map(),
  scanConfigs: new Map(),
  wifiScans: new Map(),
  deletedWifiScans: new Set()
}

export function now() {
  return new Date().toISOString()
}

// What the backend's foreign keys cascade when a map goes away.
export function deleteMap(mapId: string) {
  db.maps.delete(mapId)
  db.images.delete(mapId)
  db.wifiScans.delete(mapId)
  for (const config of db.configs.values()) {
    if (config.map_id === mapId) {
      db.configs.delete(config.id)
    }
  }
  for (const device of db.devices.values()) {
    db.devices.set(
      device.id,
      withPin(device, {
        pinned_map_id: device.pinned_map_id === mapId ? null : device.pinned_map_id,
        placements: device.placements.filter((placement) => placement.map_id !== mapId)
      })
    )
  }
}

// Like the backend's DeviceResponse: `placement` is the placement on the pinned map.
export function withPin(
  device: DeviceResponse,
  changes: Partial<Pick<DeviceResponse, 'pinned_map_id' | 'placements'>>
): DeviceResponse {
  const next = { ...device, ...changes }
  const placement = next.placements.find((item) => item.map_id === next.pinned_map_id) ?? null
  return { ...next, placement }
}

// Like DELETE /devices/{id}/pin: an anchor also loses its placement on the map it leaves.
export function unpinned(device: DeviceResponse): DeviceResponse {
  return withPin(device, {
    pinned_map_id: null,
    placements: device.placements.filter((item) => item.map_id !== device.pinned_map_id)
  })
}

export function removeAnchors(mapId: string) {
  for (const device of db.devices.values()) {
    if (device.type !== DeviceType.anchor) {
      continue
    }
    db.devices.set(
      device.id,
      withPin(device, {
        pinned_map_id: device.pinned_map_id === mapId ? null : device.pinned_map_id,
        placements: device.placements.filter((item) => item.map_id !== mapId)
      })
    )
  }
}
