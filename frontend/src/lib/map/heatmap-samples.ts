import { RSSI_MAX_DBM, RSSI_MIN_DBM, type RssiSample } from '@/lib/map/heatmap'

export type HeatmapSamplePoint = {
  id: string
  nx: number
  ny: number
  readings: number[]
}

const ACCESS_POINTS = [
  { nx: 0.14, ny: 0.16, power: -30 },
  { nx: 0.86, ny: 0.18, power: -32 },
  { nx: 0.18, ny: 0.84, power: -33 },
  { nx: 0.82, ny: 0.8, power: -35 },
  { nx: 0.48, ny: 0.46, power: -38 }
]

function sampleRssi(nx: number, ny: number) {
  let strongest = -92

  for (const accessPoint of ACCESS_POINTS) {
    const distance = Math.max(Math.hypot(nx - accessPoint.nx, ny - accessPoint.ny), 0.04)
    const wallLoss = Math.abs(nx - 0.5) < 0.035 ? 11 : 0
    const corridorLoss = Math.abs(ny - 0.52) < 0.03 ? 7 : 0
    const rssi = accessPoint.power - 24 * Math.log10(distance * 48) - wallLoss - corridorLoss
    strongest = Math.max(strongest, rssi)
  }

  if (nx > 0.86 && ny > 0.86) {
    strongest -= 16
  }

  if (nx < 0.1 && ny > 0.42 && ny < 0.62) {
    strongest -= 9
  }

  if (nx > 0.42 && nx < 0.58 && ny < 0.14) {
    strongest -= 12
  }

  return Math.min(RSSI_MAX_DBM, Math.max(RSSI_MIN_DBM, strongest))
}

export const HEATMAP_SAMPLES: HeatmapSamplePoint[] = Array.from({ length: 11 * 9 }, (_, index) => {
  const col = index % 11
  const row = Math.floor(index / 11)
  const nx = 0.04 + (col / 10) * 0.92
  const ny = 0.05 + (row / 8) * 0.9
  const jitterX = ((col * 17 + row * 13) % 7) * 0.004 - 0.012
  const jitterY = ((row * 19 + col * 11) % 7) * 0.004 - 0.012

  return {
    id: `s${index}`,
    nx: Math.min(0.97, Math.max(0.03, nx + jitterX)),
    ny: Math.min(0.97, Math.max(0.03, ny + jitterY)),
    readings: [sampleRssi(nx, ny)]
  }
})

export function strongestReading(readings: number[]) {
  if (readings.length === 0) {
    return RSSI_MIN_DBM
  }

  return Math.max(...readings)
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
