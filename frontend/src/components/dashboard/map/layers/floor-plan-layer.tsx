import { Image as KonvaImage, Layer, Rect } from 'react-konva'

import { useImageSource } from '@/hooks/ui/use-image-source'
import type { MapSize } from '@/hooks/ui/use-map-viewport'
import type { MapTheme } from '@/lib/map/map-theme'
import type { MapSource } from '@/stores/data/floor-plan-store'

function ImageFloorPlan({ url }: { url: string }) {
  const { image } = useImageSource(url)

  if (!image) {
    return null
  }

  return <KonvaImage image={image} x={0} y={0} listening={false} />
}

export function FloorPlanLayer({
  source,
  theme,
  world
}: {
  source: Extract<MapSource, { kind: 'image' }>
  theme: MapTheme
  world: MapSize
}) {
  return (
    <Layer listening={false}>
      <ImageFloorPlan url={source.url} />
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
