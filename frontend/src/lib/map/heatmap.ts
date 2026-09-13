import { contours } from 'd3-contour'

export type RssiSample = {
  x: number
  y: number
  rssi: number
}

export type HeatmapContour = {
  value: number
  coordinates: number[][][][]
}

export const RSSI_MIN_DBM = -90
export const RSSI_MAX_DBM = -30
export const HEATMAP_CELL_SIZE = 8
export const HEATMAP_THRESHOLDS = [-85, -80, -75, -70, -65, -60, -55, -50, -45, -40, -35]

function interpolateRssi(samples: RssiSample[], x: number, y: number): number {
  let numerator = 0
  let denominator = 0

  for (const sample of samples) {
    const dx = sample.x - x
    const dy = sample.y - y
    const distanceSq = dx * dx + dy * dy
    if (distanceSq < 1) {
      return sample.rssi
    }

    const weight = 1 / distanceSq
    numerator += weight * sample.rssi
    denominator += weight
  }

  return denominator === 0 ? RSSI_MIN_DBM : numerator / denominator
}

export function buildHeatmapContours(
  samples: RssiSample[],
  width: number,
  height: number,
  cellSize = HEATMAP_CELL_SIZE
): { contours: HeatmapContour[]; cellSize: number } {
  if (samples.length === 0 || width <= 0 || height <= 0) {
    return { contours: [], cellSize }
  }

  const cols = Math.max(1, Math.ceil(width / cellSize))
  const rows = Math.max(1, Math.ceil(height / cellSize))
  const values = Array.from({ length: cols * rows }, () => RSSI_MIN_DBM)

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * cellSize
      const y = (row + 0.5) * cellSize
      values[row * cols + col] = interpolateRssi(samples, x, y)
    }
  }

  const generated = contours().size([cols, rows]).smooth(true).thresholds(HEATMAP_THRESHOLDS)(
    values
  )

  return {
    cellSize,
    contours: generated.map((contour) => ({
      value: contour.value,
      coordinates: contour.coordinates
    }))
  }
}

export function rssiFill(rssi: number): string {
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  const t = Math.min(1, Math.max(0, (RSSI_MAX_DBM - rssi) / span))
  const hue = 120 * (1 - t)
  return `hsl(${hue} 75% 48% / 0.38)`
}
