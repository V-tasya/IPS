import { contours } from 'd3-contour'

import { mixHsl, mixRgb } from '@/lib/color'
import { clamp01 } from '@/lib/math'

export type RssiSample = {
  x: number
  y: number
  rssi: number
}

type HeatmapContour = {
  value: number
  coordinates: number[][][][]
}

export const RSSI_MIN_DBM = -90
export const RSSI_MAX_DBM = -30
const HEATMAP_CELL_SIZE = 8
const HEATMAP_THRESHOLDS = [-85, -80, -75, -70, -65, -60, -55, -50, -45, -40, -35]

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

function nearestDistance(samples: RssiSample[], x: number, y: number): number {
  let nearestSq = Infinity
  for (const sample of samples) {
    const dx = sample.x - x
    const dy = sample.y - y
    nearestSq = Math.min(nearestSq, dx * dx + dy * dy)
  }
  return Math.sqrt(nearestSq)
}

// The interpolated signal, or null farther than `radius` (world units) from every scan.
export function rssiAt(samples: RssiSample[], x: number, y: number, radius = Infinity) {
  if (samples.length === 0 || nearestDistance(samples, x, y) > radius) {
    return null
  }
  return interpolateRssi(samples, x, y)
}

// The coverage radius of the heatmap in world units. Without a scale there is no radius.
export function heatmapRadius(
  radiusM: number,
  map: { width_m: number | null } | null,
  worldWidth: number
) {
  return map?.width_m ? (radiusM / map.width_m) * worldWidth : Infinity
}

// The bands of the signal, and the area within `radius` of a scan as one more contour. Cells
// outside it are clipped when painting instead of getting a made-up value, so the bands do not
// pile up along its edge.
export function buildHeatmapContours(
  samples: RssiSample[],
  width: number,
  height: number,
  radius = Infinity,
  cellSize = HEATMAP_CELL_SIZE
): { contours: HeatmapContour[]; coverage: HeatmapContour | null; cellSize: number } {
  if (samples.length === 0 || width <= 0 || height <= 0) {
    return { contours: [], coverage: null, cellSize }
  }

  const cols = Math.max(1, Math.ceil(width / cellSize))
  const rows = Math.max(1, Math.ceil(height / cellSize))
  const values = Array.from({ length: cols * rows }, () => RSSI_MIN_DBM)
  const reach = Number.isFinite(radius) ? Array.from({ length: cols * rows }, () => 0) : null

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const x = (col + 0.5) * cellSize
      const y = (row + 0.5) * cellSize
      values[row * cols + col] = interpolateRssi(samples, x, y)
      if (reach) {
        reach[row * cols + col] = radius - nearestDistance(samples, x, y)
      }
    }
  }

  const generated = contours().size([cols, rows]).smooth(true).thresholds(HEATMAP_THRESHOLDS)(
    values
  )
  const coverage = reach
    ? (contours().size([cols, rows]).smooth(true).thresholds([0])(reach).at(0) ?? null)
    : null

  return {
    cellSize,
    contours: generated.map((contour) => ({
      value: contour.value,
      coordinates: contour.coordinates
    })),
    coverage: coverage && { value: coverage.value, coordinates: coverage.coordinates }
  }
}

export function heatmapAlpha(opacity: number) {
  const t = clamp01(opacity)
  return 1 - (1 - t) ** 3
}

export function rssiFill(rssi: number, lowHex: string, highHex: string, intensity: number): string {
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  const t = clamp01((RSSI_MAX_DBM - rssi) / span)
  const amount = clamp01(intensity)
  const calm = mixRgb(highHex, lowHex, t)
  const vivid = mixHsl(highHex, lowHex, t)
  const red = Math.round(calm.red + (vivid.red - calm.red) * amount)
  const green = Math.round(calm.green + (vivid.green - calm.green) * amount)
  const blue = Math.round(calm.blue + (vivid.blue - calm.blue) * amount)
  return `rgb(${red}, ${green}, ${blue})`
}

// The colors of the scale from the strongest signal to the weakest.
export function rssiLegendColors(lowHex: string, highHex: string, intensity: number) {
  const steps = 12
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  return Array.from({ length: steps + 1 }, (_, index) => {
    const rssi = RSSI_MAX_DBM - (index / steps) * span
    return rssiFill(rssi, lowHex, highHex, intensity)
  })
}

// From the strongest signal to the weakest, like the labels under the bar.
export function rssiLegendGradient(
  lowHex: string,
  highHex: string,
  intensity: number,
  direction: 'to right' | 'to left' = 'to right'
) {
  return `linear-gradient(${direction}, ${rssiLegendColors(lowHex, highHex, intensity).join(', ')})`
}

function traceContour(ctx: CanvasRenderingContext2D, contour: HeatmapContour, cellSize: number) {
  for (const polygon of contour.coordinates) {
    for (const ring of polygon) {
      ring.forEach(([gridX, gridY], index) => {
        const x = gridX * cellSize
        const y = gridY * cellSize
        if (index === 0) {
          ctx.moveTo(x, y)
        } else {
          ctx.lineTo(x, y)
        }
      })
      ctx.closePath()
    }
  }
}

export function paintHeatmap(
  ctx: CanvasRenderingContext2D,
  bands: HeatmapContour[],
  coverage: HeatmapContour | null,
  cellSize: number,
  width: number,
  height: number,
  lowHex: string,
  highHex: string,
  intensity: number
) {
  ctx.clearRect(0, 0, width, height)
  ctx.save()
  if (coverage) {
    ctx.beginPath()
    traceContour(ctx, coverage, cellSize)
    ctx.clip('evenodd')
  }
  ctx.fillStyle = lowHex
  ctx.fillRect(0, 0, width, height)

  for (const contour of bands.toSorted((left, right) => left.value - right.value)) {
    ctx.beginPath()
    traceContour(ctx, contour, cellSize)
    ctx.fillStyle = rssiFill(contour.value, lowHex, highHex, intensity)
    ctx.fill('evenodd')
  }
  ctx.restore()
}
