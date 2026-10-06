import type { MapSize } from '@/hooks/ui/use-map-viewport'

const LIGHT_INK = '#ffffff'
const DARK_INK = '#111111'

function channel(value: number) {
  const scaled = value / 255
  return scaled <= 0.03928 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

function relativeLuminance(red: number, green: number, blue: number) {
  return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue)
}

function inkForLuminance(luminance: number) {
  return luminance > 0.45 ? DARK_INK : LIGHT_INK
}

function parseRgb(color: string) {
  const hex = /^#([\da-f]{6})$/i.exec(color.trim())
  if (hex) {
    const value = Number.parseInt(hex[1], 16)
    return { red: (value >> 16) & 255, green: (value >> 8) & 255, blue: value & 255 }
  }

  const rgb = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/.exec(color)
  if (!rgb) {
    return null
  }

  return { red: Number(rgb[1]), green: Number(rgb[2]), blue: Number(rgb[3]) }
}

export function inkOnFill(fill: string) {
  const rgb = parseRgb(fill)
  if (!rgb) {
    return LIGHT_INK
  }

  return inkForLuminance(relativeLuminance(rgb.red, rgb.green, rgb.blue))
}

export function contrastStrokeAt(
  image: HTMLImageElement,
  worldX: number,
  worldY: number,
  world: MapSize,
  radius = 0
) {
  const sourceWidth = image.naturalWidth || image.width
  const sourceHeight = image.naturalHeight || image.height
  if (sourceWidth <= 0 || sourceHeight <= 0 || world.width <= 0 || world.height <= 0) {
    return null
  }

  const toImage = (x: number, y: number) => ({
    x: (x / world.width) * sourceWidth,
    y: (y / world.height) * sourceHeight
  })
  const center = toImage(worldX, worldY)
  const reach = Math.max(radius, 1)
  const points = [
    center,
    toImage(worldX + reach, worldY),
    toImage(worldX - reach, worldY),
    toImage(worldX, worldY + reach),
    toImage(worldX, worldY - reach)
  ]

  let red = 0
  let green = 0
  let blue = 0
  let count = 0

  for (const point of points) {
    const sample = samplePixel(image, point.x, point.y, sourceWidth, sourceHeight)
    if (!sample) {
      continue
    }

    red += sample.red
    green += sample.green
    blue += sample.blue
    count += 1
  }

  if (count === 0) {
    return null
  }

  return inkForLuminance(relativeLuminance(red / count, green / count, blue / count))
}

function samplePixel(
  image: HTMLImageElement,
  imageX: number,
  imageY: number,
  sourceWidth: number,
  sourceHeight: number
) {
  const x = Math.min(sourceWidth - 1, Math.max(0, Math.round(imageX)))
  const y = Math.min(sourceHeight - 1, Math.max(0, Math.round(imageY)))
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) {
    return null
  }

  try {
    context.drawImage(image, x, y, 1, 1, 0, 0, 1, 1)
    const pixel = context.getImageData(0, 0, 1, 1).data
    if (pixel[3] < 16) {
      return null
    }

    return { red: pixel[0], green: pixel[1], blue: pixel[2] }
  } catch {
    return null
  }
}
