import { LoaderCircle } from 'lucide-react'
import { AnimatePresence } from 'motion/react'

import { DeviceInfo } from '@/components/dashboard/map/device-info'
import { HeatmapInspectList } from '@/components/dashboard/map/heatmap-inspect-list'
import { MapPopup } from '@/components/dashboard/map/map-popup'
import type { HeatmapInspectTarget } from '@/hooks/map/use-heatmap-inspect'
import type { MapDevice } from '@/hooks/map/use-map-devices'
import { useElementSize } from '@/hooks/ui/use-element-size'
import type { HeatmapInspectRow } from '@/lib/heatmap/heatmap-inspect'
import { unitToWorld, worldToScreen, type MapPoint, type MapView } from '@/lib/map/map-geometry'
import {
  besideTarget,
  overlaps,
  placeAtCursor,
  placeBeside,
  placeUnder,
  type PopupBounds
} from '@/lib/map/popup-placement'
import { useDrawnMarkerStore } from '@/stores/ui/drawn-marker-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

const CURSOR_OFFSET_PX = 14
const BESIDE_GAP_PX = 12
// Between the device box and the cursor values under it.
const DOCK_GAP_PX = 8

export function FloorPlanLoading() {
  return (
    <output className="flex items-center gap-2 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      Loading floor plan
    </output>
  )
}

// The boxes over the map: the selected device and the heatmap values under the cursor and on a
// scanned point. While a distance is measured, they are hidden.
export function MapPopups({
  bounds,
  view,
  cursorBox,
  rowsAt,
  sampleBox,
  detailed,
  inverted,
  selectedDevice,
  dimmed,
  measuring
}: {
  bounds: PopupBounds
  view: MapView
  cursorBox: HeatmapInspectTarget | null
  rowsAt: (world: MapPoint) => HeatmapInspectRow[]
  sampleBox: HeatmapInspectTarget | null
  detailed: boolean
  inverted: boolean
  selectedDevice: MapDevice | null
  // The selected device is being dragged.
  dimmed: boolean
  measuring: boolean
}) {
  const markerSize = useSettingsStore((state) => state.markers.size)
  const dotSize = useSettingsStore((state) => state.scanPoints.size)
  const {
    ref: deviceRef,
    width: deviceWidth,
    height: deviceHeight
  } = useElementSize<HTMLDivElement>('border')
  const {
    ref: sampleRef,
    width: sampleWidth,
    height: sampleHeight
  } = useElementSize<HTMLDivElement>('border')
  const {
    ref: cursorRef,
    width: cursorWidth,
    height: cursorHeight
  } = useElementSize<HTMLDivElement>('border')

  const device = measuring ? null : selectedDevice
  // Where the marker is drawn, so the box moves with a tag gliding to its new position.
  const drawnDevice = useDrawnMarkerStore((state) =>
    device ? state.positions[device.device.id] : undefined
  )
  const deviceCenter = device ? (drawnDevice ?? unitToWorld(device, view.world)) : null
  const deviceTarget = deviceCenter
    ? besideTarget(worldToScreen(deviceCenter, view), markerSize * view.scale)
    : null
  const deviceSize = { width: deviceWidth, height: deviceHeight }
  const besideDevice = deviceTarget
    ? placeBeside(deviceTarget, deviceSize, bounds, BESIDE_GAP_PX)
    : null

  const cursor = measuring ? null : cursorBox
  const cursorSize = { width: cursorWidth, height: cursorHeight }
  const atCursor = cursor
    ? placeAtCursor({ x: cursor.left, y: cursor.top }, cursorSize, bounds, CURSOR_OFFSET_PX)
    : null
  // Where the cursor values would cover the device box, they move under it and show the values at
  // the device instead of under the cursor, until the cursor moves away.
  const docked =
    besideDevice !== null &&
    atCursor !== null &&
    deviceHeight > 0 &&
    cursorWidth > 0 &&
    overlaps({ ...atCursor, ...cursorSize }, { ...besideDevice, ...deviceSize }, DOCK_GAP_PX)
  // Docked, the two stop at the bottom of the map together: the device box leaves room under it.
  const devicePlace =
    docked && deviceTarget
      ? placeBeside(
          deviceTarget,
          deviceSize,
          { ...bounds, bottom: bounds.bottom - cursorHeight - DOCK_GAP_PX },
          BESIDE_GAP_PX
        )
      : besideDevice
  const cursorPlace =
    docked && devicePlace
      ? placeUnder({ ...devicePlace, ...deviceSize }, cursorSize, bounds, DOCK_GAP_PX)
      : atCursor
  const deviceRows = docked && deviceCenter ? rowsAt(deviceCenter) : null
  const cursorRows = deviceRows && deviceRows.length > 0 ? deviceRows : (cursor?.rows ?? [])

  const sample = measuring ? null : sampleBox
  const samplePlace = sample
    ? placeBeside(
        besideTarget({ x: sample.left, y: sample.top }, dotSize * view.scale),
        { width: sampleWidth, height: sampleHeight },
        bounds,
        BESIDE_GAP_PX
      )
    : null

  return (
    <>
      <AnimatePresence>
        {device && devicePlace ? (
          <MapPopup
            key={device.device.id}
            ref={deviceRef}
            left={devicePlace.left}
            top={devicePlace.top}
            slot={deviceHeight === 0 ? null : docked ? 'over-cursor-values' : 'beside'}
            side={devicePlace.side}
            dimmed={dimmed}
            className="px-2.5 py-2"
          >
            <DeviceInfo device={device.device} rangings={device.rangings} pinned={device.pinned} />
          </MapPopup>
        ) : null}
      </AnimatePresence>
      {cursorPlace ? (
        <MapPopup
          ref={cursorRef}
          left={cursorPlace.left}
          top={cursorPlace.top}
          slot={
            cursorWidth === 0
              ? null
              : docked && device
                ? `under-${device.device.id}`
                : `cursor-${atCursor?.slot}`
          }
          dimmed={dimmed}
          className="px-2 py-1"
        >
          <HeatmapInspectList rows={cursorRows} detailed={detailed} inverted={inverted} />
        </MapPopup>
      ) : null}
      <AnimatePresence>
        {sample && samplePlace ? (
          <MapPopup
            key={sample.id}
            ref={sampleRef}
            left={samplePlace.left}
            top={samplePlace.top}
            slot={sampleHeight === 0 ? null : 'beside'}
            side={samplePlace.side}
            className="px-2 py-1"
          >
            <HeatmapInspectList rows={sample.rows} detailed={detailed} inverted={inverted} />
          </MapPopup>
        ) : null}
      </AnimatePresence>
    </>
  )
}
