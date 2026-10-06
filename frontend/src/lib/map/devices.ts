export type MapDevice = {
  id: string
  name: string
  kind: 'anchor' | 'tag'
  rssi: number
  nx: number
  ny: number
}

export const MAP_DEVICES: MapDevice[] = [
  { id: 'a1', name: 'A1', kind: 'anchor', nx: 0.22, ny: 0.28, rssi: -42 },
  { id: 'a2', name: 'A2', kind: 'anchor', nx: 0.72, ny: 0.3, rssi: -55 },
  { id: 'a3', name: 'A3', kind: 'anchor', nx: 0.5, ny: 0.72, rssi: -61 },
  { id: 't1', name: 'T1', kind: 'tag', nx: 0.38, ny: 0.48, rssi: -48 },
  { id: 't2', name: 'T2', kind: 'tag', nx: 0.62, ny: 0.58, rssi: -73 }
]

export function getMapDevice(id: string) {
  return MAP_DEVICES.find((device) => device.id === id)
}

export function devicesByKind(kind: MapDevice['kind']) {
  return MAP_DEVICES.filter((device) => device.kind === kind)
}
