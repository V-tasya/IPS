import type {
  DeviceResponse,
  MapResponse,
  PositioningConfigResponse,
  WifiNetworkResponse,
  WifiScanResponse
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
}

// The entities of the mock API. Writes change them until the page is reloaded.
export const db: MockDb = {
  maps: new Map(),
  images: new Map(),
  configs: new Map(),
  devices: new Map(),
  networks: new Map(),
  scanConfigs: new Map(),
  wifiScans: new Map()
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
    if (device.placement?.map_id === mapId) {
      db.devices.set(device.id, { ...device, placement: null })
    }
  }
}
