import { useMemo } from 'react'
import { Layer, Shape } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import { buildHeatmapContours, rssiFill } from '@/lib/map/heatmap'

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

  return Math.min(-30, Math.max(-90, strongest))
}

const MOCK_SAMPLES = Array.from({ length: 11 * 9 }, (_, index) => {
  const col = index % 11
  const row = Math.floor(index / 11)
  const nx = 0.04 + (col / 10) * 0.92
  const ny = 0.05 + (row / 8) * 0.9
  const jitterX = ((col * 17 + row * 13) % 7) * 0.004 - 0.012
  const jitterY = ((row * 19 + col * 11) % 7) * 0.004 - 0.012

  return {
    nx: Math.min(0.97, Math.max(0.03, nx + jitterX)),
    ny: Math.min(0.97, Math.max(0.03, ny + jitterY)),
    rssi: sampleRssi(nx, ny)
  }
})

export function HeatmapLayer({ world }: { world: MapSize }) {
  const result = useMemo(() => {
    const samples = MOCK_SAMPLES.map((sample) => ({
      x: sample.nx * world.width,
      y: sample.ny * world.height,
      rssi: sample.rssi
    }))

    return buildHeatmapContours(samples, world.width, world.height)
  }, [world.height, world.width])

  return (
    <Layer listening={false}>
      {result.contours.map((contour) => (
        <Shape
          key={contour.value}
          fill={rssiFill(contour.value)}
          fillRule="evenodd"
          listening={false}
          perfectDrawEnabled={false}
          sceneFunc={(ctx, shape) => {
            for (const polygon of contour.coordinates) {
              ctx.beginPath()
              for (const ring of polygon) {
                ring.forEach(([gridX, gridY], index) => {
                  const x = gridX * result.cellSize
                  const y = gridY * result.cellSize
                  if (index === 0) {
                    ctx.moveTo(x, y)
                  } else {
                    ctx.lineTo(x, y)
                  }
                })
                ctx.closePath()
              }
              ctx.fillStrokeShape(shape)
            }
          }}
        />
      ))}
    </Layer>
  )
}
