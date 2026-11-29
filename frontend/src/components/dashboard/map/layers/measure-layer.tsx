import { Circle, Layer, Line } from 'react-konva'

import type { MapPoint } from '@/lib/map/map-geometry'

function MeasureLine({
  points,
  stroke,
  radius,
  color
}: {
  points: MapPoint[]
  stroke: number
  radius: number
  color: string
}) {
  return (
    <>
      {points.length > 1 ? (
        <Line
          points={points.flatMap((point) => [point.x, point.y])}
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
    </>
  )
}

// The finished measurements and the line being drawn, which ends at the cursor.
export function MeasureLayer({
  lines,
  draft,
  scale,
  color
}: {
  lines: { id: string; start: MapPoint; end: MapPoint }[]
  draft: MapPoint[]
  scale: number
  color: string
}) {
  if (scale <= 0 || (lines.length === 0 && draft.length === 0)) {
    return null
  }

  const stroke = 2 / scale
  const radius = 4 / scale

  return (
    <Layer listening={false}>
      {lines.map((line) => (
        <MeasureLine
          key={line.id}
          points={[line.start, line.end]}
          stroke={stroke}
          radius={radius}
          color={color}
        />
      ))}
      {draft.length > 0 ? (
        <MeasureLine points={draft} stroke={stroke} radius={radius} color={color} />
      ) : null}
    </Layer>
  )
}
