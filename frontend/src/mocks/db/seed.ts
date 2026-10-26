import floorPlanUrl from '@/mocks/assets/floor-plan.png'
import { db } from '@/mocks/db/db'
import { mockDevices } from '@/mocks/fixtures/devices'
import { MOCK_MAP_ID, mockMaps } from '@/mocks/fixtures/maps'
import { mockPositioningConfigs } from '@/mocks/fixtures/positioning'
import { mockWifiNetworks } from '@/mocks/fixtures/wifi-networks'

export type MockSeed = 'default' | 'empty'

// Fills the mock database: the fixtures, or nothing at all for the empty scenario.
export function seedDb(seed: MockSeed) {
  for (const table of Object.values(db)) {
    table.clear()
  }
  if (seed === 'empty') {
    return
  }

  for (const map of mockMaps) {
    db.maps.set(map.id, structuredClone(map))
  }
  db.images.set(MOCK_MAP_ID, { kind: 'asset', url: floorPlanUrl })
  for (const config of mockPositioningConfigs) {
    db.configs.set(config.id, structuredClone(config))
  }
  for (const device of mockDevices) {
    db.devices.set(device.id, structuredClone(device))
  }
  for (const network of mockWifiNetworks) {
    db.networks.set(network.id, structuredClone(network))
  }
}
