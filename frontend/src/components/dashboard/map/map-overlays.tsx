import { LoaderCircle } from 'lucide-react'

import { DeviceInfoBox } from '@/components/dashboard/map/device-info-box'
import { HeatmapInspectBox } from '@/components/dashboard/map/heatmap-inspect-box'
import type { HeatmapInspectTarget } from '@/hooks/map/use-heatmap-inspect'
import type { MapDevice } from '@/hooks/map/use-map-devices'
import {
  measureLength,
  unitToWorld,
  worldToScreen,
  type MapPoint,
  type MapView
} from '@/lib/map/map-geometry'
import { formatMapDistance, type MapCalibration } from '@/lib/map/map-scale'
import { useSettingsStore } from '@/stores/ui/settings-store'

const CURSOR_BOX_OFFSET_PX = 14
const DEVICE_BOX_GAP_PX = 12
const MEASURE_LABEL_OFFSET_PX = 10

export function FloorPlanLoading() {
  return (
    <output className="flex items-center gap-2 rounded-md border bg-popover px-3 py-2 text-sm text-popover-foreground shadow-md">
      <LoaderCircle aria-hidden className="size-4 animate-spin" />
      Loading floor plan
    </output>
  )
}

export function HeatmapInspectBoxes({
  cursorBox,
  sampleBox,
  detailed,
  inverted
}: {
  cursorBox: HeatmapInspectTarget | null
  sampleBox: HeatmapInspectTarget | null
  detailed: boolean
  inverted: boolean
}) {
  return (
    <>
      {cursorBox ? (
        <HeatmapInspectBox
          left={cursorBox.left + CURSOR_BOX_OFFSET_PX}
          top={cursorBox.top + CURSOR_BOX_OFFSET_PX}
          rows={cursorBox.rows}
          detailed={detailed}
          inverted={inverted}
        />
      ) : null}
      {sampleBox ? (
        <HeatmapInspectBox
          left={sampleBox.left}
          top={sampleBox.top}
          rows={sampleBox.rows}
          detailed={detailed}
          inverted={inverted}
          align="left"
        />
      ) : null}
    </>
  )
}

export function SelectedDeviceBox({
  device,
  view,
  dimmed
}: {
  device: MapDevice
  view: MapView
  dimmed: boolean
}) {
  const markerSize = useSettingsStore((state) => state.markers.size)
  const center = unitToWorld(device, view.world)
  const position = worldToScreen({ x: center.x + markerSize, y: center.y }, view)

  return (
    <DeviceInfoBox
      device={device.device}
      left={position.x + DEVICE_BOX_GAP_PX}
      top={position.y}
      dimmed={dimmed}
    />
  )
}

export function MeasureLabel({
  points,
  view,
  calibration
}: {
  points: MapPoint[]
  view: MapView
  calibration: MapCalibration | null
}) {
  const last = points.at(-1)
  if (!last || points.length < 2) {
    return null
  }

  const position = worldToScreen(last, view)

  return (
    <div
      className="pointer-events-none absolute z-20 rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md"
      style={{
        left: position.x + MEASURE_LABEL_OFFSET_PX,
        top: position.y + MEASURE_LABEL_OFFSET_PX
      }}
    >
      {formatMapDistance(measureLength(points), calibration)}
    </div>
  )
}
