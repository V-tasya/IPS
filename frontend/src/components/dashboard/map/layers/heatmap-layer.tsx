import { useMemo } from 'react'
import { Layer, Shape } from 'react-konva'

import { useActiveMap } from '@/hooks/api/use-maps'
import {
  buildHeatmapContours,
  heatmapAlpha,
  heatmapRadius,
  paintHeatmap
} from '@/lib/heatmap/heatmap'
import { toRssiSamples, type HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import { mapColorHex } from '@/lib/map/map-colors'
import type { MapSize } from '@/lib/map/map-geometry'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function HeatmapLayer({
  world,
  samples,
  inverted,
  opaque
}: {
  world: MapSize
  samples: HeatmapSamplePoint[]
  // Draws a strong signal as the bad end of the scale.
  inverted: boolean
  // With no floor plan under it, a see-through heatmap would only fade into the background.
  opaque: boolean
}) {
  const { opacity, intensity, radiusM, lowColor, highColor } = useSettingsStore(
    (state) => state.heatmap
  )
  const { map } = useActiveMap()
  const radius = heatmapRadius(radiusM, map, world.width)
  const low = mapColorHex(inverted ? highColor : lowColor)
  const high = mapColorHex(inverted ? lowColor : highColor)
  const worldWidth = world.width
  const worldHeight = world.height
  const result = useMemo(() => {
    return buildHeatmapContours(
      toRssiSamples(samples, { width: worldWidth, height: worldHeight }),
      worldWidth,
      worldHeight,
      radius
    )
  }, [radius, samples, worldHeight, worldWidth])
  const heat = useMemo(() => {
    const canvas = document.createElement('canvas')
    const width = Math.max(1, Math.ceil(worldWidth))
    const height = Math.max(1, Math.ceil(worldHeight))
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (ctx) {
      paintHeatmap(
        ctx,
        result.contours,
        result.coverage,
        result.cellSize,
        width,
        height,
        low,
        high,
        intensity
      )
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
        opacity={opaque ? 1 : heatmapAlpha(opacity)}
        perfectDrawEnabled={false}
        sceneFunc={(context) => {
          context.drawImage(heat, 0, 0)
        }}
      />
    </Layer>
  )
}
