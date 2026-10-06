import { Circle, Layer } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import { resolveMarkerFill, type DeviceMarkerColor } from '@/lib/map/device-marker'
import { HEATMAP_SAMPLES } from '@/lib/map/heatmap-samples'

export function SampleDotsLayer({
  world,
  size,
  color
}: {
  world: MapSize
  size: number
  color: DeviceMarkerColor
}) {
  const fill = resolveMarkerFill(color)

  return (
    <Layer listening={false}>
      {HEATMAP_SAMPLES.map((sample) => (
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
