import {
  DeviceStatus,
  type DeviceResponse,
  type MapResponse,
  type TagPositionResponse
} from '@/api/generated/model'
import { EMPTY_VALUE, formatMac } from '@/lib/format'

const MARKER_LABEL_MAX_LENGTH = 4

const STATUS_LABELS: Record<DeviceStatus, string> = {
  [DeviceStatus.active]: 'Active',
  [DeviceStatus.inactive]: 'Inactive',
  [DeviceStatus.error]: 'Error'
}

export function deviceMarkerLabel(device: Pick<DeviceResponse, 'name' | 'mac'>) {
  if (device.name.length <= MARKER_LABEL_MAX_LENGTH) {
    return device.name
  }

  return formatMac(device.mac).replaceAll(':', '').slice(-MARKER_LABEL_MAX_LENGTH)
}

export function macEnding(mac: string) {
  return `:${mac
    .replace(/[^0-9a-f]/gi, '')
    .slice(-2)
    .toUpperCase()}`
}

export function deviceStatusLabel(status: DeviceStatus | null) {
  return status ? STATUS_LABELS[status] : 'No data'
}

export function formatBattery(level: number | null | undefined) {
  return level === null || level === undefined ? EMPTY_VALUE : `${level}%`
}

// DW3000 rule of thumb: when the total power exceeds the first path power by more than this, the
// first path is likely blocked (non-line-of-sight) and the distance reads long.
export const NLOS_THRESHOLD_DB = 6

export type DeviceRanging = {
  peerId: string
  peerName: string
  distanceM: number
  rssiDbm: number
  fppDbm: number
}

// The rangings of each device in the latest tag positions: a tag lists its anchors, an anchor the
// tags that ranged it.
export function deviceRangings(
  positions: readonly TagPositionResponse[],
  devices: readonly DeviceResponse[]
): Map<string, DeviceRanging[]> {
  const names = new Map(devices.map((device) => [device.id, device.name]))
  const rangings = new Map<string, DeviceRanging[]>()
  const add = (deviceId: string, ranging: DeviceRanging) => {
    const list = rangings.get(deviceId)
    if (list) {
      list.push(ranging)
    } else {
      rangings.set(deviceId, [ranging])
    }
  }

  for (const position of positions) {
    for (const anchor of position.anchors) {
      const reading = {
        distanceM: anchor.distance_m,
        rssiDbm: anchor.rssi_dbm,
        fppDbm: anchor.fpp_dbm
      }
      add(position.device_id, {
        ...reading,
        peerId: anchor.anchor_device_id,
        peerName: names.get(anchor.anchor_device_id) ?? EMPTY_VALUE
      })
      add(anchor.anchor_device_id, {
        ...reading,
        peerId: position.device_id,
        peerName: names.get(position.device_id) ?? EMPTY_VALUE
      })
    }
  }
  return rangings
}

// A height typed into a field, or null when it is not a number within the limits.
export function parseHeight(text: string, min: number, max: number): number | null {
  if (text.trim() === '') {
    return null
  }
  const value = Number(text)
  return Number.isFinite(value) && value >= min && value <= max ? value : null
}

export function pinnedMapName(
  device: DeviceResponse,
  activeMapId: string | null,
  maps: MapResponse[] | undefined
) {
  if (!device.pinned_map_id) {
    return 'None'
  }
  if (device.pinned_map_id === activeMapId) {
    return 'Current'
  }
  return maps?.find((map) => map.id === device.pinned_map_id)?.name ?? 'Another map'
}

export function formatHeight(meters: number) {
  return `${meters.toFixed(2)} m`
}
