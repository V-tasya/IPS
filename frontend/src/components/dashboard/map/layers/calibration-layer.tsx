import { Circle, Layer, Line } from 'react-konva'

import type { MapPoint } from '@/stores/ui/map-calibration-store'

export function CalibrationLayer({
  start,
  end,
  scale,
  color
}: {
  start: MapPoint
  end: MapPoint
  scale: number
  color: string
}) {
  if (scale <= 0) {
    return null
  }

  const stroke = 2 / scale
  const radius = 4 / scale

  return (
    <Layer listening={false}>
      <Line
        points={[start.x, start.y, end.x, end.y]}
        stroke={color}
        strokeWidth={stroke}
        lineCap="round"
        listening={false}
      />
      <Circle x={start.x} y={start.y} radius={radius} fill={color} listening={false} />
      <Circle x={end.x} y={end.y} radius={radius} fill={color} listening={false} />
    </Layer>
  )
}
