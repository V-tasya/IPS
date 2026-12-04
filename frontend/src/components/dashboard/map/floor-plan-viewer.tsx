import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { motion } from 'motion/react'
import { useCallback, useMemo, useRef, useState } from 'react'

import { DeviceType } from '@/api/generated/model'
import { FloorPlanPicker } from '@/components/dashboard/floor-plan/floor-plan-picker'
import { MapCanvas } from '@/components/dashboard/map/map-canvas'
import { MapContextMenuContent } from '@/components/dashboard/map/map-context-menu'
import { MapControls } from '@/components/dashboard/map/map-controls'
import { FloorPlanLoading, MapPopups } from '@/components/dashboard/map/map-overlays'
import { MapScale } from '@/components/dashboard/map/map-scale'
import { MeasureLabels } from '@/components/dashboard/map/measure-labels'
import { ScanDeleteBar } from '@/components/dashboard/map/scan-delete-bar'
import { useDeviceList } from '@/hooks/api/use-devices'
import { useHeatmapInspect } from '@/hooks/map/use-heatmap-inspect'
import { useImageSource } from '@/hooks/map/use-image-source'
import { useMapDeviceInteraction } from '@/hooks/map/use-map-device-interaction'
import { useMapExport } from '@/hooks/map/use-map-export'
import type { MapGestureHandlers } from '@/hooks/map/use-map-gestures'
import { useMapTools } from '@/hooks/map/use-map-tools'
import { useMapViewport } from '@/hooks/map/use-map-viewport'
import { useScanDeleteTool } from '@/hooks/map/use-scan-delete-tool'
import { useStartCalibration } from '@/hooks/map/use-start-calibration'
import { useElementSize } from '@/hooks/ui/use-element-size'
import { screenToWorld, type MapPoint, type MapView } from '@/lib/map/map-geometry'
import { getMapSourceKey, getMapWorldSize, useFloorPlanStore } from '@/stores/data/floor-plan-store'

const HIDDEN_MAP = { opacity: 0, scale: 0.97 }

export function FloorPlanViewer({
  controlsOffsetRight = 0,
  controlsOffsetLeft = 0
}: {
  controlsOffsetRight?: number
  controlsOffsetLeft?: number
}) {
  const source = useFloorPlanStore((state) => state.source)
  const loadingPlan = useFloorPlanStore((state) => state.loading)
  const { image, status: imageStatus } = useImageSource(
    source.kind === 'image' ? source.url : undefined
  )
  const devices = useDeviceList()
  const anchors = useMemo(
    () => (devices.data ?? []).filter((device) => device.type === DeviceType.anchor),
    [devices.data]
  )
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const sourceKey = getMapSourceKey(source)
  // A map shows up once its image is there, instead of popping in while it loads.
  const imageShown = imageStatus === 'loaded' || imageStatus === 'error'
  const { width: worldWidth, height: worldHeight } = getMapWorldSize(source)
  const viewport = useMapViewport(
    { width: worldWidth, height: worldHeight },
    { width, height },
    sourceKey
  )
  const view = useMemo(
    (): MapView => ({
      scale: viewport.scale,
      position: viewport.position,
      world: { width: worldWidth, height: worldHeight }
    }),
    [viewport.position, viewport.scale, worldHeight, worldWidth]
  )
  const toWorld = useCallback((point: MapPoint | null) => screenToWorld(point, view), [view])
  const stageRef = useRef<KonvaStage>(null)
  const contextPointRef = useRef<MapPoint | null>(null)
  const [cursorPoint, setCursorPoint] = useState<MapPoint | null>(null)
  const tools = useMapTools(source, toWorld)
  const interaction = useMapDeviceInteraction(view, viewport.centerOn, toWorld)
  const heatmap = useHeatmapInspect(view, cursorPoint)
  const scanDelete = useScanDeleteTool(view, heatmap.scanPoints)
  const startCalibration = useStartCalibration()
  const exportMap = useMapExport(stageRef, view)

  if (source.kind === 'none') {
    return (
      <section
        aria-label="Floor plan viewer"
        className="flex h-full min-h-0 min-w-0 items-center justify-center bg-muted/30 p-6"
      >
        {loadingPlan ? (
          <FloorPlanLoading />
        ) : (
          <div className="w-full max-w-xs">
            <FloorPlanPicker />
          </div>
        )}
      </section>
    )
  }

  const handlers: MapGestureHandlers = {
    onWheelZoom: viewport.zoomAt,
    onPanBy: viewport.panBy,
    onDevicePointerDown: interaction.onDevicePointerDown,
    onDeviceClick: interaction.onDeviceClick,
    onBackgroundClick: (point) => {
      interaction.onBackgroundClick()
      heatmap.tapSample(point)
    },
    onDeviceDragBy: interaction.onDeviceDragBy,
    onDeviceDragEnd: interaction.onDeviceDragEnd,
    onMapPointer: (point) => {
      setCursorPoint(point)
      tools.onPointerMove(point)
    },
    onCalibratePointerDown: tools.onCalibratePointerDown,
    onMeasurePointerDown: tools.onMeasurePointerDown,
    onScanPick: scanDelete.onClick,
    onScanAreaChange: scanDelete.onAreaChange,
    onScanAreaEnd: scanDelete.onAreaEnd,
    onContextMenuPoint: (point) => {
      contextPointRef.current = point
    }
  }

  return (
    <section aria-label="Floor plan viewer" className="relative h-full min-h-0 min-w-0 bg-muted/30">
      <div ref={ref} className="h-full w-full overflow-hidden">
        {width > 0 && height > 0 ? (
          <motion.div
            key={sourceKey}
            className="h-full w-full"
            initial={HIDDEN_MAP}
            animate={imageShown ? { opacity: 1, scale: 1 } : HIDDEN_MAP}
            transition={{ duration: 0.35, ease: 'easeOut' }}
          >
            <MapCanvas
              size={{ width, height }}
              view={view}
              stageRef={stageRef}
              handlers={handlers}
              calibrating={tools.picking}
              measuring={tools.measuring}
              pickingScans={scanDelete.active}
              contextMenu={
                <MapContextMenuContent
                  anchors={anchors}
                  scaled={tools.calibration !== null}
                  measuring={tools.hasMeasurement}
                  onPlace={(id) => interaction.placeDevice(id, contextPointRef.current)}
                  onMeasure={() => tools.beginMeasure(contextPointRef.current)}
                  onClearMeasure={tools.clearMeasure}
                />
              }
              image={image}
              devices={interaction.devices}
              heatmapSamples={heatmap.samples}
              scanPoints={heatmap.scanPoints}
              calibrationSegment={tools.calibrationSegment}
              measurements={tools.measurements}
              measureDraft={tools.measureDraft}
            />
          </motion.div>
        ) : null}
      </div>
      {loadingPlan || imageStatus === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <FloorPlanLoading />
        </div>
      ) : null}
      {/* The sidebars lie over the map, so the boxes are cut off where they begin. */}
      <div
        className="pointer-events-none absolute inset-0 z-20"
        style={{ clipPath: `inset(0 ${controlsOffsetRight}px 0 ${controlsOffsetLeft}px)` }}
      >
        <MapPopups
          bounds={{
            left: controlsOffsetLeft,
            top: 0,
            right: width - controlsOffsetRight,
            bottom: height
          }}
          view={view}
          cursorBox={heatmap.cursorBox}
          rowsAt={heatmap.rowsAt}
          sampleBox={scanDelete.active ? null : heatmap.sampleBox}
          detailed={heatmap.detailed}
          inverted={heatmap.inverted}
          selectedDevice={interaction.selectedDevice}
          dimmed={interaction.dragging}
          measuring={tools.measuring}
        />
        <MeasureLabels
          measurements={tools.measurements}
          draft={tools.measureDraft}
          bounds={{
            left: controlsOffsetLeft,
            top: 0,
            right: width - controlsOffsetRight,
            bottom: height
          }}
          view={view}
          calibration={tools.calibration}
        />
      </div>
      {scanDelete.active ? (
        <ScanDeleteBar offsetLeft={controlsOffsetLeft} offsetRight={controlsOffsetRight} />
      ) : null}
      <MapScale
        scale={viewport.scale}
        status={tools.scaleStatus}
        onSetScale={startCalibration}
        calibration={tools.calibration}
        offsetLeft={controlsOffsetLeft}
      />
      <MapControls
        onZoomIn={() => viewport.zoomTowardCenter(1)}
        onZoomOut={() => viewport.zoomTowardCenter(-1)}
        onFit={viewport.fit}
        onExport={imageShown ? () => void exportMap() : undefined}
        offsetRight={controlsOffsetRight}
      />
    </section>
  )
}
