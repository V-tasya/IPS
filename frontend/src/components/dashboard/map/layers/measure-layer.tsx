import { Circle, Layer, Line } from 'react-konva'

import type { MapPoint } from '@/stores/ui/map-calibration-store'

export function MeasureLayer({
  points,
  scale,
  color
}: {
  points: MapPoint[]
  scale: number
  color: string
}) {
  if (scale <= 0 || points.length === 0) {
    return null
  }

  const stroke = 2 / scale
  const radius = 4 / scale
  const flat = points.flatMap((point) => [point.x, point.y])

  return (
    <Layer listening={false}>
      {points.length > 1 ? (
        <Line
          points={flat}
          stroke={color}
          strokeWidth={stroke}
          lineCap="round"
          lineJoin="round"
          listening={false}
        />
      ) : null}
      {points.map((point, index) => (
        <Circle
          key={`${point.x}-${point.y}-${index}`}
          x={point.x}
          y={point.y}
          radius={radius}
          fill={color}
          listening={false}
        />
      ))}
    </Layer>
  )
}
