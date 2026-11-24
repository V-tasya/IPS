// The topics of backend/src/ips/domains/*/messages.py.

export const SERVICE_TOPIC = 'service'

const UWB_PREFIX = 'uwb:'

export function uwbTopic(mapId: string) {
  return `${UWB_PREFIX}${mapId}`
}

export function mapIdOfUwbTopic(topic: string) {
  return topic.startsWith(UWB_PREFIX) ? topic.slice(UWB_PREFIX.length) : null
}

export const WIFI_SCANS_TOPIC = 'wifi_scans'
