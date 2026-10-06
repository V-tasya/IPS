import { Image as KonvaImage, Layer, Rect } from 'react-konva'

import type { MapSize } from '@/hooks/ui/use-map-viewport'
import type { MapTheme } from '@/lib/map/map-theme'

export function FloorPlanLayer({
  image,
  theme,
  world
}: {
  image: HTMLImageElement | null
  theme: MapTheme
  world: MapSize
}) {
  return (
    <Layer listening={false}>
      {image ? <KonvaImage image={image} x={0} y={0} listening={false} /> : null}
      <Rect
        x={0}
        y={0}
        width={world.width}
        height={world.height}
        fillEnabled={false}
        stroke={theme.canvas.stroke}
        strokeWidth={2}
        listening={false}
      />
    </Layer>
  )
}
