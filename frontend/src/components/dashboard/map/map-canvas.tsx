import type { Stage as KonvaStage } from 'konva/lib/Stage'
import type { ReactNode, RefObject } from 'react'

import { CalibrationLayer } from '@/components/dashboard/map/layers/calibration-layer'
import { FloorPlanLayer } from '@/components/dashboard/map/layers/floor-plan-layer'
import { HeatmapLayer } from '@/components/dashboard/map/layers/heatmap-layer'
import { MarkersLayer } from '@/components/dashboard/map/layers/markers-layer'
import { MeasureLayer } from '@/components/dashboard/map/layers/measure-layer'
import { ScanPointsLayer } from '@/components/dashboard/map/layers/scan-points-layer'
import { TagTrailsLayer } from '@/components/dashboard/map/layers/tag-trails-layer'
import { MapStage } from '@/components/dashboard/map/map-stage'
import type { MapDevice } from '@/hooks/map/use-map-devices'
import type { MapGestureHandlers } from '@/hooks/map/use-map-gestures'
import { useMapLayers } from '@/hooks/map/use-map-layers'
import { useMapTheme } from '@/hooks/map/use-map-theme'
import { useTagTrails } from '@/hooks/map/use-tag-trails'
import type { HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import { mapColorHex } from '@/lib/map/map-colors'
import type { MapPoint, MapSize, MapView } from '@/lib/map/map-geometry'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'
import type { Measurement } from '@/stores/ui/map-measure-store'
import { useScanDeleteStore } from '@/stores/ui/scan-delete-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

const NOTHING_PICKED: Record<string, true> = {}

export function MapCanvas({
  size,
  view,
  stageRef,
  handlers,
  calibrating,
  measuring,
  pickingScans,
  contextMenu,
  image,
  devices,
  heatmapSamples,
  scanPoints,
  calibrationSegment,
  measurements,
  measureDraft
}: {
  size: MapSize
  view: MapView
  stageRef: RefObject<KonvaStage | null>
  handlers: MapGestureHandlers
  calibrating: boolean
  measuring: boolean
  pickingScans: boolean
  contextMenu: ReactNode
  image: HTMLImageElement | null
  devices: MapDevice[]
  heatmapSamples: HeatmapSamplePoint[]
  scanPoints: HeatmapSamplePoint[]
  calibrationSegment: { start: MapPoint; end: MapPoint } | null
  measurements: Measurement[]
  measureDraft: MapPoint[]
}) {
  const { visible } = useMapLayers()
  const theme = useMapTheme()
  const showScanPoints = useHeatmapStore((state) => state.showScanPoints)
  const scanPointStyle = useSettingsStore((state) => state.scanPoints)
  const picked = useScanDeleteStore((state) => state.selected)
  const pickArea = useScanDeleteStore((state) => state.area)
  const { tagTrail, tagColor } = useSettingsStore((state) => state.markers)
  const showTrails = tagTrail && visible.tags
  useTagTrails(devices, showTrails)
  const { scale, world } = view

  return (
    <MapStage
      width={size.width}
      height={size.height}
      scale={scale}
      x={view.position.x}
      y={view.position.y}
      stageRef={stageRef}
      handlers={handlers}
      calibrating={calibrating}
      measuring={measuring}
      pickingScans={pickingScans}
      contextMenu={contextMenu}
    >
      {visible.floorPlan ? <FloorPlanLayer image={image} theme={theme} world={world} /> : null}
      {(visible.heatmap || visible.channelHeatmap) && scanPoints.length > 0 ? (
        <HeatmapLayer
          world={world}
          samples={heatmapSamples}
          inverted={visible.channelHeatmap}
          opaque={!visible.floorPlan || !image}
        />
      ) : null}
      {showScanPoints || pickingScans ? (
        <ScanPointsLayer
          world={world}
          samples={scanPoints}
          size={scanPointStyle.size}
          color={scanPointStyle.color}
          scale={scale}
          picked={pickingScans ? picked : NOTHING_PICKED}
          area={pickingScans ? pickArea : null}
        />
      ) : null}
      {showTrails ? (
        <TagTrailsLayer world={world} scale={scale} color={mapColorHex(tagColor)} />
      ) : null}
      {visible.anchors || visible.tags ? (
        <MarkersLayer
          world={world}
          devices={devices}
          showAnchors={visible.anchors}
          showTags={visible.tags}
          theme={theme}
          image={image}
        />
      ) : null}
      {calibrationSegment ? (
        <CalibrationLayer
          start={calibrationSegment.start}
          end={calibrationSegment.end}
          scale={scale}
          color={theme.foreground}
        />
      ) : null}
      <MeasureLayer
        lines={measurements}
        draft={measureDraft}
        scale={scale}
        color={theme.foreground}
      />
    </MapStage>
  )
}
