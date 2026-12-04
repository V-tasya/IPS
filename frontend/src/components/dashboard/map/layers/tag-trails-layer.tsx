import { Layer, Line } from 'react-konva'

import { unitToWorld, type MapSize } from '@/lib/map/map-geometry'
import { useTagTrailStore } from '@/stores/data/tag-trail-store'
import { useDrawnMarkerStore } from '@/stores/ui/drawn-marker-store'

// A dashed line through the last positions of each tag, ending where its marker is drawn.
export function TagTrailsLayer({
  world,
  scale,
  color
}: {
  world: MapSize
  scale: number
  color: string
}) {
  const trails = useTagTrailStore((state) => state.trails)
  const drawn = useDrawnMarkerStore((state) => state.positions)
  if (scale <= 0) {
    return null
  }

  return (
    <Layer listening={false}>
      {Object.entries(trails).map(([id, trail]) => {
        const points = trail.map((point) => unitToWorld(point, world))
        const marker = drawn[id]
        if (marker) {
          points.push(marker)
        }
        if (points.length < 2) {
          return null
        }
        return (
          <Line
            key={id}
            points={points.flatMap((point) => [point.x, point.y])}
            stroke={color}
            strokeWidth={2 / scale}
            dash={[6 / scale, 5 / scale]}
            lineCap="round"
            lineJoin="round"
            listening={false}
          />
        )
      })}
    </Layer>
  )
}
