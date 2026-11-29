// The topics of backend/src/ips/domains/*/messages.py.

export const SERVICE_TOPIC = 'service'

export const MQTT_TOPIC = 'mqtt'

const UWB_PREFIX = 'uwb:'

export function uwbTopic(mapId: string) {
  return `${UWB_PREFIX}${mapId}`
}

export function mapIdOfUwbTopic(topic: string) {
  return topic.startsWith(UWB_PREFIX) ? topic.slice(UWB_PREFIX.length) : null
}

export const WIFI_SCANS_TOPIC = 'wifi_scans'

const MAP_WIFI_SCANS_PREFIX = 'map_wifi_scans:'

export function mapWifiScansTopic(mapId: string) {
  return `${MAP_WIFI_SCANS_PREFIX}${mapId}`
}

export function mapIdOfMapWifiScansTopic(topic: string) {
  return topic.startsWith(MAP_WIFI_SCANS_PREFIX) ? topic.slice(MAP_WIFI_SCANS_PREFIX.length) : null
}
