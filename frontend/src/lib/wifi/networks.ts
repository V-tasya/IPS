import type { WifiNetworkResponse } from '@/api/generated/model'
import { formatMac } from '@/lib/format'
import { isNewer } from '@/lib/time'

export type WifiSignalLevel = 0 | 1 | 2 | 3 | 4

export type WifiNetworkName = {
  name: string
  // Tells apart networks that share a name.
  detail: string | null
}

type WifiHeatmapOption = WifiNetworkName & {
  network: WifiNetworkResponse
}

const SIGNAL_THRESHOLDS_DBM = [-55, -67, -80] as const
const MAC_TAIL_LENGTH = 5

export function wifiSignalLevel(rssiDbm: number | null | undefined): WifiSignalLevel {
  if (rssiDbm === null || rssiDbm === undefined) {
    return 0
  }

  if (rssiDbm >= SIGNAL_THRESHOLDS_DBM[0]) {
    return 4
  }

  if (rssiDbm >= SIGNAL_THRESHOLDS_DBM[1]) {
    return 3
  }

  return rssiDbm >= SIGNAL_THRESHOLDS_DBM[2] ? 2 : 1
}

export function wifiNetworkLabel(network: Pick<WifiNetworkResponse, 'ssid'>) {
  return network.ssid ?? 'Hidden network'
}

// Access points that broadcast the same SSID. A hidden network has no SSID to share.
export function wifiAccessPoints(networks: WifiNetworkResponse[], network: WifiNetworkResponse) {
  if (network.ssid === null) {
    return [network]
  }

  return networks.filter((item) => item.ssid === network.ssid)
}

export function wifiNetworkName(
  networks: WifiNetworkResponse[],
  network: WifiNetworkResponse
): WifiNetworkName {
  const unique = network.ssid !== null && wifiAccessPoints(networks, network).length === 1
  return {
    name: wifiNetworkLabel(network),
    detail: unique ? null : formatMac(network.mac).slice(-MAC_TAIL_LENGTH)
  }
}

// One option per access point, or one per SSID when access points are merged.
export function wifiHeatmapOptions(
  networks: WifiNetworkResponse[],
  mergeSsid: boolean
): WifiHeatmapOption[] {
  if (!mergeSsid) {
    return networks.map((network) => ({ network, ...wifiNetworkName(networks, network) }))
  }

  return networks.flatMap((network) => {
    const accessPoints = wifiAccessPoints(networks, network)
    if (accessPoints[0].id !== network.id) {
      return []
    }

    return accessPoints.length === 1
      ? { network, ...wifiNetworkName(networks, network) }
      : {
          network,
          name: wifiNetworkLabel(network),
          detail: `${accessPoints.length} APs`
        }
  })
}

// When the newest scan was taken. The measurements of one scan share this time.
export function latestScanTime(networks: WifiNetworkResponse[]) {
  let latest: string | undefined
  for (const network of networks) {
    const measuredAt = network.last_measurement?.measured_at
    if (measuredAt && isNewer(measuredAt, latest)) {
      latest = measuredAt
    }
  }

  return latest
}
