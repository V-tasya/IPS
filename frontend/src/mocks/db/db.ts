import type {
  DeviceResponse,
  MapResponse,
  PositioningConfigResponse,
  WifiNetworkResponse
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
}

// The entities of the mock API. Writes change them until the page is reloaded.
export const db: MockDb = {
  maps: new Map(),
  images: new Map(),
  configs: new Map(),
  devices: new Map(),
  networks: new Map()
}

export function now() {
  return new Date().toISOString()
}

// What the backend's foreign keys cascade when a map goes away.
export function deleteMap(mapId: string) {
  db.maps.delete(mapId)
  db.images.delete(mapId)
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

// The backend stores a MAC in lower case with colons, whichever form it was sent in.
export function normalizeMac(mac: string) {
  return mac.toLowerCase().replaceAll('-', ':')
}

export function isMacTaken(mac: string, exceptDeviceId?: string) {
  return [...db.devices.values()].some(
    (device) => device.id !== exceptDeviceId && device.mac === normalizeMac(mac)
  )
}
