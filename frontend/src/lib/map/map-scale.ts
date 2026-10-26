export type MapLengthUnit = 'm' | 'ft'

export type MapCalibration = {
  metersPerPixel: number
  unit: MapLengthUnit
  length: number
}

const METERS_PER_FOOT = 0.3048
const MAX_BAR_PX = 112

function fromMeters(meters: number, unit: MapLengthUnit) {
  return unit === 'ft' ? meters / METERS_PER_FOOT : meters
}

export function toMeters(length: number, unit: MapLengthUnit) {
  return unit === 'ft' ? length * METERS_PER_FOOT : length
}

export function mapScaleBar(
  scale: number,
  calibration?: MapCalibration | null,
  maxBarPx = MAX_BAR_PX
) {
  if (!Number.isFinite(scale) || scale <= 0 || maxBarPx <= 0) {
    return { width: 0, label: '0 px' }
  }

  if (calibration && calibration.metersPerPixel > 0) {
    const maxMeters = (maxBarPx / scale) * calibration.metersPerPixel
    const maxAmount = fromMeters(maxMeters, calibration.unit)
    const amount = niceLength(maxAmount)
    const meters = toMeters(amount, calibration.unit)
    return {
      width: (meters / calibration.metersPerPixel) * scale,
      label: formatLength(amount, calibration.unit)
    }
  }

  const worldPx = niceLength(maxBarPx / scale)
  return {
    width: worldPx * scale,
    label: formatPixels(worldPx)
  }
}

function niceLength(maxAmount: number) {
  if (!Number.isFinite(maxAmount) || maxAmount <= 0) {
    return 0
  }

  const exponent = Math.floor(Math.log10(maxAmount))
  const magnitude = 10 ** exponent
  let length = magnitude

  for (const step of [1, 2, 5, 10]) {
    const candidate = step * magnitude
    if (candidate <= maxAmount + 1e-9) {
      length = candidate
    }
  }

  return length
}

function formatPixels(value: number) {
  if (value >= 1000) {
    const thousands = value / 1000
    const text = Number.isInteger(thousands) ? String(thousands) : thousands.toFixed(1)
    return `${text}k px`
  }

  if (value < 10) {
    return `${trimNumber(value)} px`
  }

  return `${Math.round(value)} px`
}

function formatLength(value: number, unit: MapLengthUnit) {
  if (unit === 'm' && value >= 1000) {
    return `${trimNumber(value / 1000)} km`
  }

  return `${trimNumber(value)} ${unit}`
}

export function formatMapDistance(worldPx: number, calibration?: MapCalibration | null) {
  if (!Number.isFinite(worldPx) || worldPx < 0) {
    return calibration ? `0 ${calibration.unit}` : '0 px'
  }

  if (!calibration || calibration.metersPerPixel <= 0) {
    return formatPixels(worldPx)
  }

  const meters = worldPx * calibration.metersPerPixel
  if (calibration.unit === 'ft') {
    return formatMeasured(fromMeters(meters, 'ft'), 'ft')
  }

  if (meters >= 1000) {
    return `${trimNumber(meters / 1000)} km`
  }

  return formatMeasured(meters, 'm')
}

function formatMeasured(value: number, unit: string) {
  if (value >= 100) {
    return `${Math.round(value)} ${unit}`
  }

  if (value >= 10) {
    return `${value.toFixed(1)} ${unit}`
  }

  return `${value.toFixed(2)} ${unit}`
}

function trimNumber(value: number) {
  if (Number.isInteger(value)) {
    return String(value)
  }

  return value.toFixed(1).replace(/\.0$/, '')
}

// How many pixels of the floor plan make a meter or a foot, like "150.9 px / m".
export function formatPixelsPerUnit({ metersPerPixel, unit }: MapCalibration) {
  const pixels = toMeters(1, unit) / metersPerPixel
  return `${pixels.toFixed(pixels < 10 ? 2 : 1)} px / ${unit}`
}
