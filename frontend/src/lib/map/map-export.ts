import type { Stage as KonvaStage } from 'konva/lib/Stage'

import type { MapView } from '@/lib/map/map-geometry'

// Larger maps are scaled down to keep the file and the canvas within what browsers allow.
const MAX_EXPORT_SIDE_PX = 4096
// Sizes of the footer for an image 1000 px wide. A wider image gets a proportionally larger one.
const FOOTER_HEIGHT_PX = 72
const PADDING_PX = 16
const LEGEND_WIDTH_PX = 240
const LEGEND_HEIGHT_PX = 10
const TITLE_FONT_PX = 15
const LABEL_FONT_PX = 12
// A file is printed and shared outside the app, so it does not follow the theme.
const EXPORT_BACKGROUND = '#ffffff'
const EXPORT_FOREGROUND = '#1f2937'

export type MapExportLegend = {
  // Colors from the left end of the bar to the right one.
  colors: string[]
  left: string
  right: string
}

export type MapExportOptions = {
  title: string
  legend: MapExportLegend | null
}

// The whole map at the resolution of its image, whatever part of it is in view, with a footer that
// names it and explains the colors.
export function renderMapExport(
  stage: KonvaStage,
  view: MapView,
  options: MapExportOptions
): HTMLCanvasElement {
  const { scale, position, world } = view
  const outputWidth = Math.min(world.width, MAX_EXPORT_SIDE_PX)
  const pixelRatio = outputWidth / (world.width * scale)
  const map = stage.toCanvas({
    x: position.x,
    y: position.y,
    width: world.width * scale,
    height: world.height * scale,
    pixelRatio
  })

  const unit = Math.max(1, map.width / 1000)
  const canvas = document.createElement('canvas')
  canvas.width = map.width
  canvas.height = map.height + Math.round(FOOTER_HEIGHT_PX * unit)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('The browser could not create an image')
  }

  ctx.fillStyle = EXPORT_BACKGROUND
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(map, 0, 0)
  drawFooter(ctx, options, map.height, canvas.width, unit)
  return canvas
}

function drawFooter(
  ctx: CanvasRenderingContext2D,
  { title, legend }: MapExportOptions,
  top: number,
  width: number,
  unit: number
) {
  const padding = PADDING_PX * unit
  const legendWidth = LEGEND_WIDTH_PX * unit
  const middle = top + (FOOTER_HEIGHT_PX * unit) / 2
  ctx.textBaseline = 'middle'
  ctx.fillStyle = EXPORT_FOREGROUND
  ctx.font = `600 ${TITLE_FONT_PX * unit}px Onest, sans-serif`
  ctx.fillText(title, padding, middle, width - legendWidth - padding * 3)

  if (!legend || legend.colors.length === 0) {
    return
  }

  const left = width - legendWidth - padding
  const barHeight = LEGEND_HEIGHT_PX * unit
  const barTop = middle - barHeight - 2 * unit
  const gradient = ctx.createLinearGradient(left, 0, left + legendWidth, 0)
  legend.colors.forEach((color, index) => {
    gradient.addColorStop(index / Math.max(legend.colors.length - 1, 1), color)
  })
  ctx.fillStyle = gradient
  ctx.fillRect(left, barTop, legendWidth, barHeight)

  ctx.fillStyle = EXPORT_FOREGROUND
  ctx.font = `${LABEL_FONT_PX * unit}px "Martian Mono", monospace`
  ctx.textBaseline = 'top'
  ctx.textAlign = 'left'
  ctx.fillText(legend.left, left, middle + 4 * unit)
  ctx.textAlign = 'right'
  ctx.fillText(legend.right, left + legendWidth, middle + 4 * unit)
  ctx.textAlign = 'left'
}

function pad(value: number) {
  return String(value).padStart(2, '0')
}

export function exportFileName(parts: string[], date = new Date()) {
  const stamp = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}`
  const slug = parts
    .map((part) =>
      part
        .toLowerCase()
        .replaceAll(/[^a-z0-9]+/g, '-')
        .replaceAll(/^-+|-+$/g, '')
    )
    .filter(Boolean)
    .join('-')
  return `${slug || 'map'}-${stamp}.png`
}

export function downloadCanvas(canvas: HTMLCanvasElement, fileName: string) {
  return new Promise<void>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The browser could not encode the image'))
        return
      }
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = fileName
      document.body.append(link)
      link.click()
      link.remove()
      // Safari starts the download after the click returns, so the URL has to outlive it.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      resolve()
    }, 'image/png')
  })
}
