import { RSSI_MIN_DBM, type RssiSample } from '@/lib/heatmap/heatmap'
import { unitToWorld, type MapSize } from '@/lib/map/map-geometry'

export type HeatmapReading = {
  networkId: string
  rssi: number
}

export type HeatmapSamplePoint = {
  id: string
  nx: number
  ny: number
  readings: HeatmapReading[]
}

function strongestReading(readings: HeatmapReading[]) {
  if (readings.length === 0) {
    return RSSI_MIN_DBM
  }

  return Math.max(...readings.map((reading) => reading.rssi))
}

// Keeps only the scans that saw one of these networks. A scan without them says nothing about
// them: the tag may have been told to scan other networks only. The reach of the heatmap ends it
// where no scan heard them.
export function samplesOfNetworks(
  samples: HeatmapSamplePoint[],
  networkIds: ReadonlySet<string>
): HeatmapSamplePoint[] {
  return samples.flatMap((sample) => {
    const readings = sample.readings.filter((reading) => networkIds.has(reading.networkId))
    return readings.length > 0 ? [{ ...sample, readings }] : []
  })
}

export function toRssiSamples(samples: HeatmapSamplePoint[], world: MapSize): RssiSample[] {
  return samples.map((sample) => ({
    ...unitToWorld(sample, world),
    rssi: strongestReading(sample.readings)
  }))
}
