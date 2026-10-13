import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { LoaderCircle } from 'lucide-react'
import type { RefObject, ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { DeviceType } from '@/api/generated/model'
import { FloorPlanPicker } from '@/components/dashboard/floor-plan-picker'
import { DeviceInfoBox } from '@/components/dashboard/map/device-info-box'
import { CalibrationLayer } from '@/components/dashboard/map/layers/calibration-layer'
import { FloorPlanLayer } from '@/components/dashboard/map/layers/floor-plan-layer'
import { HeatmapLayer } from '@/components/dashboard/map/layers/heatmap-layer'
import { MarkersLayer } from '@/components/dashboard/map/layers/markers-layer'
import { MeasureLayer } from '@/components/dashboard/map/layers/measure-layer'
import { SampleDotsLayer } from '@/components/dashboard/map/layers/sample-dots-layer'
import { MapContextMenuContent } from '@/components/dashboard/map/map-context-menu'
import { MapControls } from '@/components/dashboard/map/map-controls'
import { MapScale, type MapScaleStatus } from '@/components/dashboard/map/map-scale'
import { MapStage } from '@/components/dashboard/map/map-stage'
import { RssiInspectBox } from '@/components/dashboard/map/rssi-inspect-box'
import { useDevices } from '@/hooks/data/use-devices'
import { useMapDevices, type MapDevice } from '@/hooks/data/use-map-devices'
import {
  useChannelHeatmap,
  useHeatmapNetworks,
  useHeatmapSamples
} from '@/hooks/data/use-wifi-heatmap'
import { useElementSize } from '@/hooks/ui/use-element-size'
import { useImageSource } from '@/hooks/ui/use-image-source'
import { useMapLayers } from '@/hooks/ui/use-map-layers'
import { useMapTheme } from '@/hooks/ui/use-map-theme'
import { useMapViewport } from '@/hooks/ui/use-map-viewport'
import { useStartCalibration } from '@/hooks/ui/use-start-calibration'
import type { DeviceMarkerColor } from '@/lib/map/device-marker'
import { clampUnit } from '@/lib/map/device-position'
import { rssiAt } from '@/lib/map/heatmap'
import {
  channelRssiRow,
  channelScanRows,
  cursorRssiRows,
  scanRssiRows
} from '@/lib/map/heatmap-inspect'
import {
  detectedSamples,
  samplesOfNetworks,
  toRssiSamples,
  type HeatmapSamplePoint
} from '@/lib/map/heatmap-samples'
import { formatMapDistance } from '@/lib/map/map-scale'
import type { MapTheme } from '@/lib/map/map-theme'
import { getMapSourceKey, getMapWorldSize, useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'
import { useMapCalibrationStore, type MapPoint } from '@/stores/ui/map-calibration-store'
import { measureLength, useMapMeasureStore } from '@/stores/ui/map-measure-store'

const DEVICE_BOX_GAP_PX = 12

function FloorPlanLoading() {
  return (
    <output className="flex items-center gap-2 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      Loading floor plan
    </output>
  )
}

function MapCanvas({
  image,
  width,
  height,
  world,
  devices,
  heatmapSamples,
  heatmapInverted,
  scanDots,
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
  onBackgroundClick,
  onDeviceDragBy,
  onDeviceDragEnd,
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
  devices: MapDevice[]
  heatmapSamples: HeatmapSamplePoint[]
  heatmapInverted: boolean
  scanDots: HeatmapSamplePoint[]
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
  onBackgroundClick: () => void
  onDeviceDragBy: (dx: number, dy: number) => void
  onDeviceDragEnd: () => void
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
      onBackgroundClick={onBackgroundClick}
      onDeviceDragBy={onDeviceDragBy}
      onDeviceDragEnd={onDeviceDragEnd}
      onMapPointer={onMapPointer}
      calibrating={calibrating}
      onCalibratePointerDown={onCalibratePointerDown}
      measuring={measuring}
      onMeasurePointerDown={onMeasurePointerDown}
      onContextMenuPoint={onContextMenuPoint}
      contextMenu={contextMenu}
    >
      {showFloorPlan ? <FloorPlanLayer image={image} theme={theme} world={world} /> : null}
      {showHeatmap && scanDots.length > 0 ? (
        <HeatmapLayer world={world} samples={heatmapSamples} inverted={heatmapInverted} />
      ) : null}
      {showSampleDots ? (
        <SampleDotsLayer
          world={world}
          samples={scanDots}
          size={sampleDotSize}
          color={sampleDotColor}
        />
      ) : null}
      {showAnchors || showTags ? (
        <MarkersLayer
          world={world}
          devices={devices}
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
  const { image, status: imageStatus } = useImageSource(
    source.kind === 'image' ? source.url : undefined
  )
  const loadingPlan = useFloorPlanStore((state) => state.loading)
  const { visible } = useMapLayers()
  const theme = useMapTheme()
  const { devices } = useDevices()
  const anchors = useMemo(
    () => (devices.data ?? []).filter((device) => device.type === DeviceType.anchor),
    [devices.data]
  )
  const mapDevices = useMapDevices()
  const mapDevicesRef = useRef(mapDevices)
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
  const [draggingDevice, setDraggingDevice] = useState(false)
  const selectedDeviceId = useSelectionStore((state) => state.selectedDeviceId)
  const markerSize = useDeviceMarkerStore((state) => state.size)
  const startCalibration = useStartCalibration()
  const showCursorRssi = useDeviceMarkerStore((state) => state.showCursorRssi)
  const showSampleDots = useDeviceMarkerStore((state) => state.showSampleDots)
  const sampleDotSize = useDeviceMarkerStore((state) => state.sampleDotSize)
  const sampleDotColor = useDeviceMarkerStore((state) => state.sampleDotColor)
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const { networks, accessPoints } = useHeatmapNetworks()
  const channelMode = visible.channelHeatmap
  const heatmapShown = visible.heatmap || channelMode
  const heatmapUsed = heatmapShown || showCursorRssi || showSampleDots
  const { scans, samples: networkSamples, detected } = useHeatmapSamples(heatmapUsed)
  const { channel, samples: channelSamples } = useChannelHeatmap(heatmapUsed)
  const heatmapSamples = channelMode ? channelSamples : networkSamples
  // A network is drawn where it was seen. A channel was measured by every scan.
  const scanDots = channelMode ? channelSamples : detected
  const inspect = useMemo(
    () => ({ networks, selected: accessPoints, showAll: showAllNetworks }),
    [accessPoints, networks, showAllNetworks]
  )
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
    if (source.kind === 'image' && source.metersPerPixel !== null) {
      useMapCalibrationStore.getState().setScale(source.metersPerPixel)
    }
  }, [source, sourceKey])

  useEffect(() => {
    scaleRef.current = viewport.scale
    worldRef.current = { width: worldWidth, height: worldHeight }
  }, [viewport.scale, worldHeight, worldWidth])

  useEffect(() => {
    mapDevicesRef.current = mapDevices
  }, [mapDevices])

  const onDevicePointerDown = useCallback((id: string) => {
    const selection = useSelectionStore.getState()
    if (selection.selectedDeviceId === id) {
      return 'armed'
    }

    selection.selectDevice(id)
    return 'select'
  }, [])

  const onDeviceClick = useCallback((id: string) => {
    const selection = useSelectionStore.getState()
    selection.selectDevice(selection.selectedDeviceId === id ? null : id)
  }, [])

  const onBackgroundClick = useCallback(() => {
    useSelectionStore.getState().selectDevice(null)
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

      useSelectionStore.getState().selectDevice(id)
      useDevicePositionStore.getState().setPosition(id, {
        nx: clampUnit(worldPoint.x / worldWidth),
        ny: clampUnit(worldPoint.y / worldHeight)
      })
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
    const id = useSelectionStore.getState().selectedDeviceId
    const currentScale = scaleRef.current
    const currentWorld = worldRef.current
    if (!id || currentScale === 0 || currentWorld.width === 0 || currentWorld.height === 0) {
      return
    }

    const mapDevice = mapDevicesRef.current.find((item) => item.device.id === id)
    if (mapDevice?.device.type !== DeviceType.anchor) {
      return
    }

    // The store is ahead of the last render during a fast drag.
    const positionStore = useDevicePositionStore.getState()
    const current = positionStore.positions[id] ?? mapDevice

    positionStore.setPosition(id, {
      nx: clampUnit(current.nx + dx / currentScale / currentWorld.width),
      ny: clampUnit(current.ny + dy / currentScale / currentWorld.height)
    })
    setDraggingDevice(true)
  }, [])

  const onDeviceDragEnd = useCallback(() => {
    setDraggingDevice(false)
  }, [])

  const ping = useDevicePositionStore((state) => state.ping)
  const centerOnRef = useRef(viewport.centerOn)

  useEffect(() => {
    centerOnRef.current = viewport.centerOn
  }, [viewport.centerOn])

  useEffect(() => {
    if (!ping || worldWidth <= 0 || worldHeight <= 0) {
      return
    }

    const point = mapDevicesRef.current.find((item) => item.device.id === ping.id)
    if (!point) {
      return
    }

    centerOnRef.current(point.nx * worldWidth, point.ny * worldHeight)
  }, [ping, worldHeight, worldWidth])

  const rssiSamples = useMemo(
    () =>
      scanDots.length > 0
        ? toRssiSamples(heatmapSamples, { width: worldWidth, height: worldHeight })
        : [],
    [heatmapSamples, scanDots, worldHeight, worldWidth]
  )
  const rssiSamplesByNetwork = useMemo(() => {
    const size = { width: worldWidth, height: worldHeight }
    const byNetwork = new Map<string, ReturnType<typeof toRssiSamples>>()
    for (const network of networks) {
      const samples = samplesOfNetworks(scans, new Set([network.id]))
      if (detectedSamples(samples).length > 0) {
        byNetwork.set(network.id, toRssiSamples(samples, size))
      }
    }
    return byNetwork
  }, [networks, scans, worldHeight, worldWidth])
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

    const rows = !channelMode
      ? cursorRssiRows(inspect, rssiSamplesByNetwork, rssiSamples, worldX, worldY)
      : rssiSamples.length > 0
        ? [channelRssiRow(channel, rssiAt(rssiSamples, worldX, worldY))]
        : []
    return rows.length > 0 ? { left: cursorPoint.x, top: cursorPoint.y, rows } : null
  }, [
    channel,
    channelMode,
    cursorPoint,
    inspect,
    rssiSamples,
    rssiSamplesByNetwork,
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
      showCursorRssi ||
      !cursorPoint ||
      viewport.scale === 0 ||
      worldWidth <= 0 ||
      worldHeight <= 0
    ) {
      return null
    }

    const worldX = (cursorPoint.x - viewport.position.x) / viewport.scale
    const worldY = (cursorPoint.y - viewport.position.y) / viewport.scale
    return nearestSample(scanDots, worldX, worldY, worldWidth, worldHeight, sampleDotSize)
  }, [
    cursorPoint,
    scanDots,
    sampleDotSize,
    showCursorRssi,
    showSampleDots,
    viewport.position.x,
    viewport.position.y,
    viewport.scale,
    worldHeight,
    worldWidth
  ])
  const hoveredSampleRows = (sample: HeatmapSamplePoint) => {
    const scanned = scans.find((scan) => scan.id === sample.id)?.readings ?? []
    if (!channelMode) {
      return scanRssiRows(inspect, showAllNetworks ? scanned : sample.readings)
    }

    const rows = channelScanRows(networks, scanned, channel)
    return rows.length > 0 ? rows : [channelRssiRow(channel, sample.readings[0].rssi)]
  }
  const sampleBox = hoveredSample
    ? {
        left: viewport.position.x + hoveredSample.nx * worldWidth * viewport.scale,
        top: viewport.position.y + hoveredSample.ny * worldHeight * viewport.scale,
        rows: hoveredSampleRows(hoveredSample)
      }
    : null

  const selectedDevice = mapDevices.find(
    ({ device }) =>
      device.id === selectedDeviceId &&
      (device.type === DeviceType.anchor ? visible.anchors : visible.tags)
  )
  const scaleStatus: MapScaleStatus = picking
    ? 'picking'
    : calibrationStart && calibrationEnd
      ? 'ready'
      : calibration
        ? 'set'
        : 'unset'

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

  return (
    <section aria-label="Floor plan viewer" className="relative h-full min-h-0 min-w-0 bg-muted/30">
      <div ref={ref} className="h-full w-full overflow-hidden">
        {width > 0 && height > 0 ? (
          <MapCanvas
            image={image}
            width={width}
            height={height}
            world={world}
            devices={mapDevices}
            heatmapSamples={heatmapSamples}
            heatmapInverted={channelMode}
            scanDots={scanDots}
            scale={viewport.scale}
            x={viewport.position.x}
            y={viewport.position.y}
            stageRef={stageRef}
            theme={theme}
            showFloorPlan={visible.floorPlan}
            showHeatmap={heatmapShown}
            showAnchors={visible.anchors}
            showTags={visible.tags}
            onWheelZoom={viewport.zoomAt}
            onPanBy={viewport.panBy}
            onDevicePointerDown={onDevicePointerDown}
            onDeviceClick={onDeviceClick}
            onBackgroundClick={onBackgroundClick}
            onDeviceDragBy={onDeviceDragBy}
            onDeviceDragEnd={onDeviceDragEnd}
            onMapPointer={onMapPointer}
            calibrating={picking}
            onCalibratePointerDown={onCalibratePointerDown}
            measuring={measuring}
            onMeasurePointerDown={onMeasurePointerDown}
            onContextMenuPoint={onContextMenuPoint}
            contextMenu={
              <MapContextMenuContent
                anchors={anchors}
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
      {loadingPlan || imageStatus === 'loading' ? (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <FloorPlanLoading />
        </div>
      ) : null}
      {cursorRssi ? (
        <RssiInspectBox
          left={cursorRssi.left + 14}
          top={cursorRssi.top + 14}
          rows={cursorRssi.rows}
          detailed={showAllNetworks && !channelMode}
          inverted={channelMode}
        />
      ) : null}
      {sampleBox ? (
        <RssiInspectBox
          left={sampleBox.left}
          top={sampleBox.top}
          rows={sampleBox.rows}
          detailed={showAllNetworks && !channelMode}
          inverted={channelMode}
          align="left"
        />
      ) : null}
      {selectedDevice ? (
        <DeviceInfoBox
          device={selectedDevice.device}
          left={
            viewport.position.x +
            (selectedDevice.nx * worldWidth + markerSize) * viewport.scale +
            DEVICE_BOX_GAP_PX
          }
          top={viewport.position.y + selectedDevice.ny * worldHeight * viewport.scale}
          dimmed={draggingDevice}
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
      <MapScale
        scale={viewport.scale}
        status={scaleStatus}
        onSetScale={startCalibration}
        calibration={calibration}
        offsetLeft={controlsOffsetLeft}
      />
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
  samples: HeatmapSamplePoint[],
  worldX: number,
  worldY: number,
  worldWidth: number,
  worldHeight: number,
  radius: number
) {
  let best: HeatmapSamplePoint | null = null
  let bestDistance = radius

  for (const sample of samples) {
    const distance = Math.hypot(sample.nx * worldWidth - worldX, sample.ny * worldHeight - worldY)
    if (distance <= bestDistance) {
      best = sample
      bestDistance = distance
    }
  }

  return best
}
