import { inkForLuminance, relativeLuminance } from '@/lib/color'
import type { MapSize } from '@/lib/map/map-geometry'
import { clamp } from '@/lib/math'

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

  return inkForLuminance(
    relativeLuminance({ red: red / count, green: green / count, blue: blue / count })
  )
}

function samplePixel(
  image: HTMLImageElement,
  imageX: number,
  imageY: number,
  sourceWidth: number,
  sourceHeight: number
) {
  const x = clamp(Math.round(imageX), 0, sourceWidth - 1)
  const y = clamp(Math.round(imageY), 0, sourceHeight - 1)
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
