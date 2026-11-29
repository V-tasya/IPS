import type { WifiNetworkResponse } from '@/api/generated/model'
import { rssiAt, type RssiSample } from '@/lib/heatmap/heatmap'
import type { HeatmapReading } from '@/lib/heatmap/heatmap-samples'
import { channelContributions, channelReadingId } from '@/lib/wifi/channels'
import { wifiNetworkLabel, wifiNetworkName, type WifiNetworkName } from '@/lib/wifi/networks'

export type HeatmapInspectRow = WifiNetworkName & {
  id: string
  // Null where the heatmap has no data: farther than its reach from every scan.
  rssi: number | null
  selected: boolean
}

type InspectContext = {
  networks: WifiNetworkResponse[]
  selected: WifiNetworkResponse[]
  showAll: boolean
}

function networkRow(
  { networks, selected }: InspectContext,
  network: WifiNetworkResponse,
  rssi: number | null
): HeatmapInspectRow {
  return {
    id: network.id,
    ...wifiNetworkName(networks, network),
    rssi,
    selected: selected.some((item) => item.id === network.id)
  }
}

// The interpolated signal under the cursor. Merged access points count as one network, unless
// every network is listed on its own.
export function cursorInspectRows(
  context: InspectContext,
  samplesByNetwork: ReadonlyMap<string, RssiSample[]>,
  mergedSamples: RssiSample[],
  x: number,
  y: number,
  radius: number
): HeatmapInspectRow[] {
  const { networks, selected, showAll } = context
  if (!showAll && selected.length > 1) {
    return mergedSamples.length === 0
      ? []
      : [
          {
            id: selected[0].id,
            name: wifiNetworkLabel(selected[0]),
            detail: null,
            rssi: rssiAt(mergedSamples, x, y, radius),
            selected: true
          }
        ]
  }

  return (showAll ? networks : selected).flatMap((network) => {
    const samples = samplesByNetwork.get(network.id)
    return samples ? [networkRow(context, network, rssiAt(samples, x, y, radius))] : []
  })
}

export function scanInspectRows(
  context: InspectContext,
  readings: HeatmapReading[]
): HeatmapInspectRow[] {
  return context.networks.flatMap((network) => {
    const reading = readings.find((item) => item.networkId === network.id)
    return reading ? [networkRow(context, network, reading.rssi)] : []
  })
}

export function channelInspectRow(channel: number, rssi: number | null): HeatmapInspectRow {
  return {
    id: channelReadingId(channel),
    name: `Channel ${channel}`,
    detail: null,
    rssi,
    selected: true
  }
}

// The networks one scan saw on the channel or next to it, each with what it adds to the channel.
export function channelScanRows(
  networks: WifiNetworkResponse[],
  readings: HeatmapReading[],
  channel: number
): HeatmapInspectRow[] {
  const contributions = channelContributions(readings, networks, channel)
  return networks.flatMap((network) => {
    const contribution = contributions.find((item) => item.networkId === network.id)
    return contribution
      ? [
          {
            id: network.id,
            name: wifiNetworkLabel(network),
            detail: `ch ${network.channel}`,
            rssi: contribution.rssi,
            selected: false
          }
        ]
      : []
  })
}
