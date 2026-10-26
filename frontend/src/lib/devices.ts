import {
  DeviceStatus,
  TelemetryMessageType,
  type DeviceResponse,
  type ListTelemetryParams
} from '@/api/generated/model'
import { EMPTY_VALUE, formatMac } from '@/lib/format'

const MARKER_LABEL_MAX_LENGTH = 4

const STATUS_LABELS: Record<DeviceStatus, string> = {
  [DeviceStatus.active]: 'Active',
  [DeviceStatus.inactive]: 'Inactive',
  [DeviceStatus.error]: 'Error'
}

type NamedDevice = Pick<DeviceResponse, 'name' | 'mac'>

export function deviceLabel(device: NamedDevice) {
  return device.name ?? formatMac(device.mac)
}

export function deviceMarkerLabel(device: NamedDevice) {
  if (device.name && device.name.length <= MARKER_LABEL_MAX_LENGTH) {
    return device.name
  }

  return formatMac(device.mac).replaceAll(':', '').slice(-MARKER_LABEL_MAX_LENGTH)
}

export function deviceStatusLabel(status: DeviceStatus | null) {
  return status ? STATUS_LABELS[status] : 'No data'
}

export function formatBattery(level: number | null | undefined) {
  return level === null || level === undefined ? EMPTY_VALUE : `${level}%`
}

// The query of a device's newest service message. Its REST answer and the WebSocket events share
// the key.
export function latestServiceParams(deviceId: string): ListTelemetryParams {
  return { device_id: deviceId, type: TelemetryMessageType.service, limit: 1 }
}
