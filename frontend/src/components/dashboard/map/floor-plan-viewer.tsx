import type { Stage as KonvaStage } from 'konva/lib/Stage'
import type { RefObject, ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { CalibrationLayer } from '@/components/dashboard/map/layers/calibration-layer'
import { FloorPlanLayer } from '@/components/dashboard/map/layers/floor-plan-layer'
import { HeatmapLayer } from '@/components/dashboard/map/layers/heatmap-layer'
import { MarkersLayer } from '@/components/dashboard/map/layers/markers-layer'
import { MeasureLayer } from '@/components/dashboard/map/layers/measure-layer'
import { SampleDotsLayer } from '@/components/dashboard/map/layers/sample-dots-layer'
import { MapContextMenuContent } from '@/components/dashboard/map/map-context-menu'
import { MapControls } from '@/components/dashboard/map/map-controls'
import { MapScale } from '@/components/dashboard/map/map-scale'
import { MapStage } from '@/components/dashboard/map/map-stage'
import { useElementSize } from '@/hooks/ui/use-element-size'
import { useImageSource } from '@/hooks/ui/use-image-source'
import { useMapLayers } from '@/hooks/ui/use-map-layers'
import { useMapTheme } from '@/hooks/ui/use-map-theme'
import { useMapViewport } from '@/hooks/ui/use-map-viewport'
import type { DeviceMarkerColor } from '@/lib/map/device-marker'
import { rssiAt } from '@/lib/map/heatmap'
import { formatDbm, HEATMAP_SAMPLES, toRssiSamples } from '@/lib/map/heatmap-samples'
import { formatMapDistance } from '@/lib/map/map-scale'
import type { MapTheme } from '@/lib/map/map-theme'
import { getMapSourceKey, getMapWorldSize, useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'
import { devicePosition, useDeviceSelectionStore } from '@/stores/ui/device-selection-store'
import { useMapCalibrationStore, type MapPoint } from '@/stores/ui/map-calibration-store'
import { measureLength, useMapMeasureStore } from '@/stores/ui/map-measure-store'

function MapCanvas({
  image,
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
  onPanBy,
  onDevicePointerDown,
  onDeviceClick,
  onBackgroundPointerDown,
  onDeviceDragBy,
  onMapPointer,
  calibrating,
  onCalibratePointerDown,
  measuring,
  onMeasurePointerDown,
  onContextMenuPoint,
  contextMenu,
  showSampleDots,
  sampleDotSize,
  sampleDotColor,
  calibrationSegment,
  measurePoints
}: {
  image: HTMLImageElement | null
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
  onDevicePointerDown: (id: string) => 'armed' | 'select'
  onDeviceClick: (id: string) => void
  onBackgroundPointerDown: () => void
  onDeviceDragBy: (dx: number, dy: number) => void
  onMapPointer: (point: { x: number; y: number } | null) => void
  calibrating: boolean
  onCalibratePointerDown: (point: { x: number; y: number }) => void
  measuring: boolean
  onMeasurePointerDown: (point: { x: number; y: number }) => void
  onContextMenuPoint: (point: { x: number; y: number }) => void
  contextMenu: ReactNode
  showSampleDots: boolean
  sampleDotSize: number
  sampleDotColor: DeviceMarkerColor
  calibrationSegment: { start: MapPoint; end: MapPoint } | null
  measurePoints: MapPoint[]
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
      onDevicePointerDown={onDevicePointerDown}
      onDeviceClick={onDeviceClick}
      onBackgroundPointerDown={onBackgroundPointerDown}
      onDeviceDragBy={onDeviceDragBy}
      onMapPointer={onMapPointer}
      calibrating={calibrating}
      onCalibratePointerDown={onCalibratePointerDown}
      measuring={measuring}
      onMeasurePointerDown={onMeasurePointerDown}
      onContextMenuPoint={onContextMenuPoint}
      contextMenu={contextMenu}
    >
      {showFloorPlan ? <FloorPlanLayer image={image} theme={theme} world={world} /> : null}
      {showHeatmap ? <HeatmapLayer world={world} /> : null}
      {showSampleDots ? (
        <SampleDotsLayer world={world} size={sampleDotSize} color={sampleDotColor} />
      ) : null}
      {showAnchors || showTags ? (
        <MarkersLayer
          world={world}
          showAnchors={showAnchors}
          showTags={showTags}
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
      {measurePoints.length > 0 ? (
        <MeasureLayer points={measurePoints} scale={scale} color={theme.foreground} />
      ) : null}
    </MapStage>
  )
}

export function FloorPlanViewer({
  controlsOffsetRight = 0,
  controlsOffsetLeft = 0
}: {
  controlsOffsetRight?: number
  controlsOffsetLeft?: number
}) {
  const source = useFloorPlanStore((state) => state.source)
  const { image } = useImageSource(source.kind === 'image' ? source.url : undefined)
  const { visible } = useMapLayers()
  const theme = useMapTheme()
  const { ref, width, height } = useElementSize<HTMLDivElement>()
  const world = getMapWorldSize(source)
  const sourceKey = getMapSourceKey(source)
  const viewport = useMapViewport(world, { width, height }, sourceKey)
  const stageRef = useRef<KonvaStage>(null)
  const scaleRef = useRef(viewport.scale)
  const worldRef = useRef(world)
  const worldWidth = world.width
  const worldHeight = world.height
  const [cursorPoint, setCursorPoint] = useState<{ x: number; y: number } | null>(null)
  const showCursorRssi = useDeviceMarkerStore((state) => state.showCursorRssi)
  const showSampleDots = useDeviceMarkerStore((state) => state.showSampleDots)
  const sampleDotSize = useDeviceMarkerStore((state) => state.sampleDotSize)
  const sampleDotColor = useDeviceMarkerStore((state) => state.sampleDotColor)
  const picking = useMapCalibrationStore((state) => state.picking)
  const calibrationStart = useMapCalibrationStore((state) => state.start)
  const calibrationEnd = useMapCalibrationStore((state) => state.end)
  const calibrationHover = useMapCalibrationStore((state) => state.hover)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const measuring = useMapMeasureStore((state) => state.active)
  const measurePoints = useMapMeasureStore((state) => state.points)
  const measureHover = useMapMeasureStore((state) => state.hover)
  const contextPointRef = useRef<{ x: number; y: number } | null>(null)
  const sourceKeyRef = useRef(sourceKey)
  const rubberEnd = calibrationEnd ?? (picking ? calibrationHover : null)
  const calibrationSegment =
    calibrationStart && rubberEnd ? { start: calibrationStart, end: rubberEnd } : null

  useEffect(() => {
    if (sourceKeyRef.current === sourceKey) {
      return
    }

    sourceKeyRef.current = sourceKey
    useMapCalibrationStore.getState().reset()
    useMapMeasureStore.getState().clear()
  }, [sourceKey])

  useEffect(() => {
    scaleRef.current = viewport.scale
    worldRef.current = { width: worldWidth, height: worldHeight }
  }, [viewport.scale, worldHeight, worldWidth])

  const onDevicePointerDown = useCallback((id: string) => {
    const selected = useDeviceSelectionStore.getState().selectedId === id
    if (selected) {
      return 'armed'
    }

    useDeviceSelectionStore.getState().select(id)
    return 'select'
  }, [])

  const onDeviceClick = useCallback((id: string) => {
    const state = useDeviceSelectionStore.getState()
    state.select(state.selectedId === id ? null : id)
  }, [])

  const onBackgroundPointerDown = useCallback(() => {
    useDeviceSelectionStore.getState().select(null)
  }, [])

  const onMapPointer = useCallback(
    (point: { x: number; y: number } | null) => {
      setCursorPoint(point)
      const worldPoint = screenToWorld(
        point,
        viewport.position,
        viewport.scale,
        worldWidth,
        worldHeight
      )
      const calibrationStore = useMapCalibrationStore.getState()
      if (calibrationStore.picking && calibrationStore.start) {
        calibrationStore.setHover(worldPoint)
      } else if (calibrationStore.hover) {
        calibrationStore.setHover(null)
      }

      const measureStore = useMapMeasureStore.getState()
      if (measureStore.active && measureStore.points.length > 0) {
        measureStore.setHover(worldPoint)
      } else if (measureStore.hover) {
        measureStore.setHover(null)
      }
    },
    [viewport.position, viewport.scale, worldHeight, worldWidth]
  )

  const onCalibratePointerDown = useCallback(
    (point: { x: number; y: number }) => {
      const worldPoint = screenToWorld(
        point,
        viewport.position,
        viewport.scale,
        worldWidth,
        worldHeight
      )
      if (!worldPoint) {
        return
      }

      useMapCalibrationStore.getState().placePoint(worldPoint)
    },
    [viewport.position, viewport.scale, worldHeight, worldWidth]
  )

  const onMeasurePointerDown = useCallback(
    (point: { x: number; y: number }) => {
      const worldPoint = screenToWorld(
        point,
        viewport.position,
        viewport.scale,
        worldWidth,
        worldHeight
      )
      if (!worldPoint) {
        return
      }

      useMapMeasureStore.getState().addPoint(worldPoint)
    },
    [viewport.position, viewport.scale, worldHeight, worldWidth]
  )

  const onContextMenuPoint = useCallback((point: { x: number; y: number }) => {
    contextPointRef.current = point
  }, [])

  const onPlaceDevice = useCallback(
    (id: string) => {
      const worldPoint = screenToWorld(
        contextPointRef.current,
        viewport.position,
        viewport.scale,
        worldWidth,
        worldHeight
      )
      if (!worldPoint || worldWidth <= 0 || worldHeight <= 0) {
        return
      }

      useDeviceSelectionStore
        .getState()
        .placeAt(id, worldPoint.x / worldWidth, worldPoint.y / worldHeight)
    },
    [viewport.position, viewport.scale, worldHeight, worldWidth]
  )

  const onMeasure = useCallback(() => {
    const worldPoint = screenToWorld(
      contextPointRef.current,
      viewport.position,
      viewport.scale,
      worldWidth,
      worldHeight
    )
    if (!worldPoint) {
      return
    }

    useMapCalibrationStore.getState().cancel()
    useMapMeasureStore.getState().begin(worldPoint)
  }, [viewport.position, viewport.scale, worldHeight, worldWidth])

  const onClearMeasure = useCallback(() => {
    useMapMeasureStore.getState().clear()
  }, [])

  const shownMeasurePoints =
    measuring && measureHover ? [...measurePoints, measureHover] : measurePoints
  const measureLabelPoint = shownMeasurePoints[shownMeasurePoints.length - 1]

  const onDeviceDragBy = useCallback((dx: number, dy: number) => {
    const id = useDeviceSelectionStore.getState().selectedId
    const currentScale = scaleRef.current
    const currentWorld = worldRef.current
    if (!id || currentScale === 0 || currentWorld.width === 0 || currentWorld.height === 0) {
      return
    }

    useDeviceSelectionStore
      .getState()
      .moveBy(id, dx / currentScale / currentWorld.width, dy / currentScale / currentWorld.height)
  }, [])

  const ping = useDeviceSelectionStore((state) => state.ping)
  const centerOnRef = useRef(viewport.centerOn)

  useEffect(() => {
    centerOnRef.current = viewport.centerOn
  }, [viewport.centerOn])

  useEffect(() => {
    if (!ping || worldWidth <= 0 || worldHeight <= 0) {
      return
    }

    const point = devicePosition(ping.id, useDeviceSelectionStore.getState().positions)
    if (!point) {
      return
    }

    centerOnRef.current(point.nx * worldWidth, point.ny * worldHeight)
  }, [ping, worldHeight, worldWidth])

  const rssiSamples = useMemo(
    () => toRssiSamples(HEATMAP_SAMPLES, { width: worldWidth, height: worldHeight }),
    [worldHeight, worldWidth]
  )
  const cursorRssi = useMemo(() => {
    if (
      !showCursorRssi ||
      !cursorPoint ||
      viewport.scale === 0 ||
      worldWidth <= 0 ||
      worldHeight <= 0
    ) {
      return null
    }

    const worldX = (cursorPoint.x - viewport.position.x) / viewport.scale
    const worldY = (cursorPoint.y - viewport.position.y) / viewport.scale
    if (worldX < 0 || worldY < 0 || worldX > worldWidth || worldY > worldHeight) {
      return null
    }

    return {
      left: cursorPoint.x,
      top: cursorPoint.y,
      label: formatDbm(rssiAt(rssiSamples, worldX, worldY))
    }
  }, [
    cursorPoint,
    rssiSamples,
    showCursorRssi,
    viewport.position.x,
    viewport.position.y,
    viewport.scale,
    worldHeight,
    worldWidth
  ])
  const hoveredSample = useMemo(() => {
    if (
      !showSampleDots ||
      !cursorPoint ||
      viewport.scale === 0 ||
      worldWidth <= 0 ||
      worldHeight <= 0
    ) {
      return null
    }

    const worldX = (cursorPoint.x - viewport.position.x) / viewport.scale
    const worldY = (cursorPoint.y - viewport.position.y) / viewport.scale
    return nearestSample(worldX, worldY, worldWidth, worldHeight, sampleDotSize)
  }, [
    cursorPoint,
    sampleDotSize,
    showSampleDots,
    viewport.position.x,
    viewport.position.y,
    viewport.scale,
    worldHeight,
    worldWidth
  ])
  const sampleBox = hoveredSample
    ? {
        left: viewport.position.x + hoveredSample.nx * worldWidth * viewport.scale,
        top: viewport.position.y + hoveredSample.ny * worldHeight * viewport.scale,
        readings: hoveredSample.readings
      }
    : null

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
            image={image}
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
            onDevicePointerDown={onDevicePointerDown}
            onDeviceClick={onDeviceClick}
            onBackgroundPointerDown={onBackgroundPointerDown}
            onDeviceDragBy={onDeviceDragBy}
            onMapPointer={onMapPointer}
            calibrating={picking}
            onCalibratePointerDown={onCalibratePointerDown}
            measuring={measuring}
            onMeasurePointerDown={onMeasurePointerDown}
            onContextMenuPoint={onContextMenuPoint}
            contextMenu={
              <MapContextMenuContent
                measuring={measurePoints.length > 0}
                onPlace={onPlaceDevice}
                onMeasure={onMeasure}
                onClearMeasure={onClearMeasure}
              />
            }
            showSampleDots={showSampleDots}
            sampleDotSize={sampleDotSize}
            sampleDotColor={sampleDotColor}
            calibrationSegment={calibrationSegment}
            measurePoints={shownMeasurePoints}
          />
        ) : null}
      </div>
      {cursorRssi ? (
        <InspectBox
          left={cursorRssi.left + 14}
          top={cursorRssi.top + 14}
          lines={[cursorRssi.label]}
        />
      ) : null}
      {sampleBox ? (
        <InspectBox
          left={sampleBox.left}
          top={sampleBox.top}
          lines={sampleBox.readings.map((reading) => formatDbm(reading))}
          align="left"
        />
      ) : null}
      {measureLabelPoint && shownMeasurePoints.length > 1 ? (
        <div
          className="pointer-events-none absolute z-20 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
          style={{
            left: viewport.position.x + measureLabelPoint.x * viewport.scale + 10,
            top: viewport.position.y + measureLabelPoint.y * viewport.scale + 10
          }}
        >
          {formatMapDistance(measureLength(shownMeasurePoints), calibration)}
        </div>
      ) : null}
      <MapScale scale={viewport.scale} calibration={calibration} offsetLeft={controlsOffsetLeft} />
      <MapControls
        onZoomIn={() => viewport.zoomTowardCenter(1)}
        onZoomOut={() => viewport.zoomTowardCenter(-1)}
        onFit={viewport.fit}
        offsetRight={controlsOffsetRight}
      />
    </section>
  )
}

function screenToWorld(
  point: { x: number; y: number } | null,
  origin: { x: number; y: number },
  scale: number,
  worldWidth: number,
  worldHeight: number
) {
  if (!point || scale === 0) {
    return null
  }

  const x = (point.x - origin.x) / scale
  const y = (point.y - origin.y) / scale
  if (x < 0 || y < 0 || x > worldWidth || y > worldHeight) {
    return null
  }

  return { x, y }
}

function nearestSample(
  worldX: number,
  worldY: number,
  worldWidth: number,
  worldHeight: number,
  radius: number
) {
  let best: (typeof HEATMAP_SAMPLES)[number] | null = null
  let bestDistance = radius

  for (const sample of HEATMAP_SAMPLES) {
    const distance = Math.hypot(sample.nx * worldWidth - worldX, sample.ny * worldHeight - worldY)
    if (distance <= bestDistance) {
      best = sample
      bestDistance = distance
    }
  }

  return best
}

function InspectBox({
  left,
  top,
  lines,
  align = 'cursor'
}: {
  left: number
  top: number
  lines: string[]
  align?: 'cursor' | 'left'
}) {
  return (
    <div
      className={
        align === 'left'
          ? 'pointer-events-none absolute z-20 -translate-x-full -translate-y-1/2 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md'
          : 'pointer-events-none absolute z-20 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md'
      }
      style={{ left, top }}
    >
      {lines.map((line, index) => (
        <p key={`${line}-${index}`}>{line}</p>
      ))}
    </div>
  )
}
