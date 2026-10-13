import { useMemo } from 'react'
import { Layer, Shape } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { buildHeatmapContours, heatmapAlpha, paintHeatmap } from '@/lib/map/heatmap'
import { toRssiSamples, type HeatmapSamplePoint } from '@/lib/map/heatmap-samples'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'

export function HeatmapLayer({
  world,
  samples,
  inverted
}: {
  world: MapSize
  samples: HeatmapSamplePoint[]
  // Draws a strong signal as the bad end of the scale.
  inverted: boolean
}) {
  const opacity = useDeviceMarkerStore((state) => state.heatmapOpacity)
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)
  const lowColor = useDeviceMarkerStore((state) => state.heatmapLowColor)
  const highColor = useDeviceMarkerStore((state) => state.heatmapHighColor)
  const low = resolveMarkerFill(inverted ? highColor : lowColor)
  const high = resolveMarkerFill(inverted ? lowColor : highColor)
  const worldWidth = world.width
  const worldHeight = world.height
  const result = useMemo(() => {
    return buildHeatmapContours(
      toRssiSamples(samples, { width: worldWidth, height: worldHeight }),
      worldWidth,
      worldHeight
    )
  }, [samples, worldHeight, worldWidth])
  const heat = useMemo(() => {
    const canvas = document.createElement('canvas')
    const width = Math.max(1, Math.ceil(worldWidth))
    const height = Math.max(1, Math.ceil(worldHeight))
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      paintHeatmap(ctx, result.contours, result.cellSize, width, height, low, high, intensity)
    }
    return canvas
  }, [high, intensity, low, result, worldHeight, worldWidth])

  if (worldWidth <= 0 || worldHeight <= 0) {
    return null
  }

  return (
    <Layer listening={false}>
      <Shape
        listening={false}
        opacity={heatmapAlpha(opacity)}
        perfectDrawEnabled={false}
        sceneFunc={(context) => {
          context.drawImage(heat, 0, 0)
        }}
      />
    </Layer>
  )
}
