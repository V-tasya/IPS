import type { Stage as KonvaStage } from 'konva/lib/Stage'
import type { RefObject } from 'react'
import { useRef } from 'react'

import { FloorPlanLayer } from '@/components/dashboard/map/layers/floor-plan-layer'
import { HeatmapLayer } from '@/components/dashboard/map/layers/heatmap-layer'
import { MarkersLayer } from '@/components/dashboard/map/layers/markers-layer'
import { MapControls } from '@/components/dashboard/map/map-controls'
import { MapStage } from '@/components/dashboard/map/map-stage'
import { useElementSize } from '@/hooks/ui/use-element-size'
import { useMapLayers } from '@/hooks/ui/use-map-layers'
import { useMapTheme } from '@/hooks/ui/use-map-theme'
import { useMapViewport } from '@/hooks/ui/use-map-viewport'
import type { MapTheme } from '@/lib/map/map-theme'
import {
  getMapSourceKey,
  getMapWorldSize,
  useFloorPlanStore,
  type MapSource
} from '@/stores/data/floor-plan-store'

function MapCanvas({
  source,
  width,
  height,
  world,
  scale,
  x,
  y,
  stageRef,
  theme,
  showFloorPlan,
  showHeatmap,
  showAnchors,
  showTags,
  onWheelZoom,
  onPanBy
}: {
  source: Extract<MapSource, { kind: 'image' }>
  width: number
  height: number
  world: { width: number; height: number }
  scale: number
  x: number
  y: number
  stageRef: RefObject<KonvaStage | null>
  theme: MapTheme
  showFloorPlan: boolean
  showHeatmap: boolean
  showAnchors: boolean
  showTags: boolean
  onWheelZoom: (pointer: { x: number; y: number }, direction: 1 | -1) => void
  onPanBy: (dx: number, dy: number) => void
}) {
  return (
    <MapStage
      width={width}
      height={height}
      scale={scale}
      x={x}
      y={y}
      stageRef={stageRef}
      onWheelZoom={onWheelZoom}
      onPanBy={onPanBy}
    >
      {showFloorPlan ? <FloorPlanLayer source={source} theme={theme} world={world} /> : null}
      {showHeatmap ? <HeatmapLayer world={world} /> : null}
      {showAnchors || showTags ? (
        <MarkersLayer world={world} showAnchors={showAnchors} showTags={showTags} theme={theme} />
      ) : null}
    </MapStage>
  )
}

export function FloorPlanViewer({ controlsOffsetRight = 0 }: { controlsOffsetRight?: number }) {
  const source = useFloorPlanStore((state) => state.source)
  const { visible } = useMapLayers()
  const theme = useMapTheme()
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const world = getMapWorldSize(source)
  const sourceKey = getMapSourceKey(source)
  const viewport = useMapViewport(world, { width, height }, sourceKey)
  const stageRef = useRef<KonvaStage>(null)

  if (source.kind === 'none') {
    return (
      <section
        aria-label="Floor plan viewer"
        className="flex h-full min-h-0 min-w-0 items-center justify-center bg-muted/30 p-6"
      >
        <div className="max-w-sm space-y-2 text-center">
          <p className="font-medium tracking-tight">Floor plan viewer</p>
          <p className="text-sm text-muted-foreground">
            Load a PNG, JPG, or SVG floor plan to show it on the map.
          </p>
        </div>
      </section>
    )
  }

  return (
    <section aria-label="Floor plan viewer" className="relative h-full min-h-0 min-w-0 bg-muted/30">
      <div ref={ref} className="h-full w-full overflow-hidden">
        {width > 0 && height > 0 ? (
          <MapCanvas
            source={source}
            width={width}
            height={height}
            world={world}
            scale={viewport.scale}
            x={viewport.position.x}
            y={viewport.position.y}
            stageRef={stageRef}
            theme={theme}
            showFloorPlan={visible.floorPlan}
            showHeatmap={visible.heatmap}
            showAnchors={visible.anchors}
            showTags={visible.tags}
            onWheelZoom={viewport.zoomAt}
            onPanBy={viewport.panBy}
          />
        ) : null}
      </div>
      <MapControls
        onZoomIn={() => viewport.zoomTowardCenter(1)}
        onZoomOut={() => viewport.zoomTowardCenter(-1)}
        onFit={viewport.fit}
        offsetRight={controlsOffsetRight}
      />
    </section>
  )
}
