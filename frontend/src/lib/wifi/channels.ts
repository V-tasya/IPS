import type { WifiNetworkResponse } from '@/api/generated/model'
import { RSSI_MAX_DBM, RSSI_MIN_DBM } from '@/lib/heatmap/heatmap'
import type { HeatmapReading, HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import { clamp } from '@/lib/math'

export type ChannelSummary = {
  channel: number
  networkCount: number
  averageDbm: number
  best: boolean
}

export const WIFI_CHANNELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const

// The share of a network's band that falls into a channel this many channels away. Channels are
// 20 MHz wide and 5 MHz apart, so four apart share nothing. A simplification of the real
// spectral mask: swap this table to change the model.
const OVERLAP_BY_DISTANCE = [1, 0.75, 0.5, 0.25]

function channelOverlap(channel: number, other: number) {
  return OVERLAP_BY_DISTANCE[Math.abs(channel - other)] ?? 0
}

function toMilliwatts(dbm: number) {
  return 10 ** (dbm / 10)
}

function toDbm(milliwatts: number) {
  return 10 * Math.log10(milliwatts)
}

function channelsByNetwork(networks: WifiNetworkResponse[]) {
  return new Map(networks.map((network) => [network.id, network.channel]))
}

// What each network of one scan adds to a channel: its signal, weakened by how little of it
// overlaps the channel. Networks too far away in frequency are left out.
export function channelContributions(
  readings: HeatmapReading[],
  networks: WifiNetworkResponse[],
  channel: number
): HeatmapReading[] {
  const channels = channelsByNetwork(networks)
  return readings.flatMap((reading) => {
    const other = channels.get(reading.networkId)
    const overlap = other === undefined ? 0 : channelOverlap(channel, other)
    return overlap > 0 ? [{ ...reading, rssi: reading.rssi + toDbm(overlap) }] : []
  })
}

// Signals add up as power, not as dBm.
function totalDbm(contributions: HeatmapReading[]) {
  if (contributions.length === 0) {
    return RSSI_MIN_DBM
  }

  const milliwatts = contributions.reduce((sum, item) => sum + toMilliwatts(item.rssi), 0)
  return clamp(toDbm(milliwatts), RSSI_MIN_DBM, RSSI_MAX_DBM)
}

export function channelReadingId(channel: number) {
  return `channel-${channel}`
}

// The same shape as the samples of a network, so the heatmap draws both the same way.
export function channelSamples(
  scans: HeatmapSamplePoint[],
  networks: WifiNetworkResponse[],
  channel: number
): HeatmapSamplePoint[] {
  return scans.map((scan) => ({
    ...scan,
    readings: [
      {
        networkId: channelReadingId(channel),
        rssi: totalDbm(channelContributions(scan.readings, networks, channel))
      }
    ]
  }))
}

export function channelRanking(
  scans: HeatmapSamplePoint[],
  networks: WifiNetworkResponse[]
): ChannelSummary[] {
  if (scans.length === 0) {
    return []
  }

  // Averaged in dBm, so the few scans right next to an access point do not outweigh the rest of
  // the floor, as they would when averaging power.
  const summaries = WIFI_CHANNELS.map((channel) => {
    const total = scans.reduce(
      (sum, scan) => sum + totalDbm(channelContributions(scan.readings, networks, channel)),
      0
    )
    return {
      channel,
      networkCount: networks.filter((network) => network.channel === channel).length,
      averageDbm: total / scans.length
    }
  })
  const lowest = Math.min(...summaries.map((summary) => summary.averageDbm))
  const best = summaries.find((summary) => summary.averageDbm === lowest)

  return summaries.map((summary) => ({ ...summary, best: summary === best }))
}
