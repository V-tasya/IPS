import { RSSI_MIN_DBM, type RssiSample } from '@/lib/map/heatmap'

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

export function strongestReading(readings: HeatmapReading[]) {
  if (readings.length === 0) {
    return RSSI_MIN_DBM
  }

  return Math.max(...readings.map((reading) => reading.rssi))
}

// Keeps every scan. One that did not see these networks is left without readings and counts as
// no signal, so the heatmap fades out where the networks were out of range.
export function samplesOfNetworks(
  samples: HeatmapSamplePoint[],
  networkIds: ReadonlySet<string>
): HeatmapSamplePoint[] {
  return samples.map((sample) => ({
    ...sample,
    readings: sample.readings.filter((reading) => networkIds.has(reading.networkId))
  }))
}

export function detectedSamples(samples: HeatmapSamplePoint[]) {
  return samples.filter((sample) => sample.readings.length > 0)
}

export function toRssiSamples(
  samples: HeatmapSamplePoint[],
  world: { width: number; height: number }
): RssiSample[] {
  return samples.map((sample) => ({
    x: sample.nx * world.width,
    y: sample.ny * world.height,
    rssi: strongestReading(sample.readings)
  }))
}

export function formatDbm(rssi: number) {
  return `${Math.round(rssi)} dBm`
}
