import { Circle, Layer, Rect } from 'react-konva'

import type { HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import { mapColorHex, type MapColor } from '@/lib/map/map-colors'
import { unitToWorld, type MapSize } from '@/lib/map/map-geometry'
import type { ScanArea } from '@/stores/ui/scan-delete-store'

const PICKED_COLOR = mapColorHex('red')

export function ScanPointsLayer({
  world,
  samples,
  size,
  color,
  scale,
  picked,
  area
}: {
  world: MapSize
  samples: HeatmapSamplePoint[]
  size: number
  color: MapColor
  scale: number
  // Scans picked to be deleted, drawn red and larger.
  picked: Record<string, true>
  area: ScanArea | null
}) {
  const fill = mapColorHex(color)

  return (
    <Layer listening={false}>
      {samples.map((sample) => {
        const isPicked = picked[sample.id] === true
        return (
          <Circle
            key={sample.id}
            {...unitToWorld(sample, world)}
            radius={isPicked ? size + 2 : size}
            fill={isPicked ? PICKED_COLOR : fill}
            stroke="#ffffff"
            strokeWidth={1}
            listening={false}
          />
        )
      })}
      {area && scale > 0 ? (
        <Rect
          x={Math.min(area.start.x, area.end.x)}
          y={Math.min(area.start.y, area.end.y)}
          width={Math.abs(area.end.x - area.start.x)}
          height={Math.abs(area.end.y - area.start.y)}
          fill={`${PICKED_COLOR}26`}
          stroke={PICKED_COLOR}
          strokeWidth={1.5 / scale}
          dash={[6 / scale, 4 / scale]}
          listening={false}
        />
      ) : null}
    </Layer>
  )
}
