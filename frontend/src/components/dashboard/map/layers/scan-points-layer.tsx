import { Circle, Layer } from 'react-konva'

import type { HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import { mapColorHex, type MapColor } from '@/lib/map/map-colors'
import type { MapSize } from '@/lib/map/map-geometry'

export function ScanPointsLayer({
  world,
  samples,
  size,
  color
}: {
  world: MapSize
  samples: HeatmapSamplePoint[]
  size: number
  color: MapColor
}) {
  const fill = mapColorHex(color)

  return (
    <Layer listening={false}>
      {samples.map((sample) => (
        <Circle
          key={sample.id}
          x={sample.nx * world.width}
          y={sample.ny * world.height}
          radius={size}
          fill={fill}
          stroke="#ffffff"
          strokeWidth={1}
          listening={false}
        />
      ))}
    </Layer>
  )
}
