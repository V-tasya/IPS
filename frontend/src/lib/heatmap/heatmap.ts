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
export const HEATMAP_OPACITY_MIN = 0
export const HEATMAP_OPACITY_MAX = 1
export const HEATMAP_INTENSITY_MIN = 0
export const HEATMAP_INTENSITY_MAX = 1
export const SCAN_POINT_SIZE_MIN = 2
export const SCAN_POINT_SIZE_MAX = 72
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

export function rssiAt(samples: RssiSample[], x: number, y: number) {
  return interpolateRssi(samples, x, y)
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

export function heatmapAlpha(opacity: number) {
  const t = Math.min(1, Math.max(0, opacity))
  return 1 - (1 - t) ** 3
}

export function rssiFill(rssi: number, lowHex: string, highHex: string, intensity: number): string {
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  const t = Math.min(1, Math.max(0, (RSSI_MAX_DBM - rssi) / span))
  const amount = Math.min(1, Math.max(0, intensity))
  const calm = rgbLerp(highHex, lowHex, t)
  const vivid = hslLerp(highHex, lowHex, t)
  const red = Math.round(calm.red + (vivid.red - calm.red) * amount)
  const green = Math.round(calm.green + (vivid.green - calm.green) * amount)
  const blue = Math.round(calm.blue + (vivid.blue - calm.blue) * amount)
  return `rgb(${red}, ${green}, ${blue})`
}

// From the strongest signal to the weakest, like the labels under the bar.
export function rssiLegendGradient(
  lowHex: string,
  highHex: string,
  intensity: number,
  direction: 'to right' | 'to left' = 'to right'
) {
  const steps = 12
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  const stops = Array.from({ length: steps + 1 }, (_, index) => {
    const rssi = RSSI_MAX_DBM - (index / steps) * span
    return rssiFill(rssi, lowHex, highHex, intensity)
  })
  return `linear-gradient(${direction}, ${stops.join(', ')})`
}

export function paintHeatmap(
  ctx: CanvasRenderingContext2D,
  bands: HeatmapContour[],
  cellSize: number,
  width: number,
  height: number,
  lowHex: string,
  highHex: string,
  intensity: number
) {
  ctx.clearRect(0, 0, width, height)
  ctx.fillStyle = lowHex
  ctx.fillRect(0, 0, width, height)

  for (const contour of bands.toSorted((left, right) => left.value - right.value)) {
    ctx.beginPath()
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
    ctx.fillStyle = rssiFill(contour.value, lowHex, highHex, intensity)
    ctx.fill('evenodd')
  }
}

function hexToRgb(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  return {
    red: (value >> 16) & 255,
    green: (value >> 8) & 255,
    blue: value & 255
  }
}

function rgbLerp(fromHex: string, toHex: string, t: number) {
  const from = hexToRgb(fromHex)
  const to = hexToRgb(toHex)
  return {
    red: from.red + (to.red - from.red) * t,
    green: from.green + (to.green - from.green) * t,
    blue: from.blue + (to.blue - from.blue) * t
  }
}

function hslLerp(fromHex: string, toHex: string, t: number) {
  const from = hexToHsl(fromHex)
  const to = hexToHsl(toHex)
  return hslToRgb(
    lerpHue(from.h, to.h, t),
    from.s + (to.s - from.s) * t,
    from.l + (to.l - from.l) * t
  )
}

function hexToHsl(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16)
  const red = ((value >> 16) & 255) / 255
  const green = ((value >> 8) & 255) / 255
  const blue = (value & 255) / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const lightness = (max + min) / 2
  if (max === min) {
    return { h: 0, s: 0, l: lightness }
  }

  const delta = max - min
  const saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min)
  let hue = 0
  if (max === red) {
    hue = (green - blue) / delta + (green < blue ? 6 : 0)
  } else if (max === green) {
    hue = (blue - red) / delta + 2
  } else {
    hue = (red - green) / delta + 4
  }

  return { h: hue * 60, s: saturation, l: lightness }
}

function lerpHue(from: number, to: number, t: number) {
  let delta = to - from
  if (delta > 180) {
    delta -= 360
  }
  if (delta < -180) {
    delta += 360
  }
  return from + delta * t
}

function hslToRgb(h: number, s: number, l: number) {
  const hue = (((h % 360) + 360) % 360) / 360
  if (s === 0) {
    const channel = Math.round(l * 255)
    return { red: channel, green: channel, blue: channel }
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  const channel = (offset: number) => {
    let amount = hue + offset
    if (amount < 0) {
      amount += 1
    }
    if (amount > 1) {
      amount -= 1
    }
    if (amount < 1 / 6) {
      return p + (q - p) * 6 * amount
    }
    if (amount < 1 / 2) {
      return q
    }
    if (amount < 2 / 3) {
      return p + (q - p) * (2 / 3 - amount) * 6
    }
    return p
  }
  return {
    red: Math.round(channel(1 / 3) * 255),
    green: Math.round(channel(0) * 255),
    blue: Math.round(channel(-1 / 3) * 255)
  }
}
