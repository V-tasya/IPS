export type MapLengthUnit = 'm' | 'ft'

export type MapCalibration = {
  metersPerPixel: number
  unit: MapLengthUnit
  length: number
}

export const METERS_PER_FOOT = 0.3048
const MAX_BAR_PX = 112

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
    const maxAmount = calibration.unit === 'ft' ? maxMeters / METERS_PER_FOOT : maxMeters
    const amount = niceLength(maxAmount)
    const meters = calibration.unit === 'ft' ? amount * METERS_PER_FOOT : amount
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

function formatLength(value: number, unit: 'm' | 'ft') {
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
    return formatMeasured(meters / METERS_PER_FOOT, 'ft')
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
