import { X } from 'lucide-react'
import { motion } from 'motion/react'
import { useRef, type PointerEvent } from 'react'

import { useElementSize } from '@/hooks/ui/use-element-size'
import { measureLength, worldToScreen, type MapPoint, type MapView } from '@/lib/map/map-geometry'
import { formatMapDistance, type MapCalibration } from '@/lib/map/map-scale'
import { besideTarget, fitOnMap, placeBeside, type PopupBounds } from '@/lib/map/popup-placement'
import { useMapMeasureStore, type Measurement } from '@/stores/ui/map-measure-store'

const BESIDE_GAP_PX = 12
// The dot the measure layer draws at each end of a line.
const POINT_RADIUS_PX = 4

type Drag = { pointerX: number; pointerY: number; left: number; top: number }

// The length of a measurement next to the end of its line. A finished one can be dragged
// elsewhere, keeps a dashed line to its measurement there, and has a button that removes it.
function MeasureLabel({
  start,
  end,
  labelOffset,
  bounds,
  view,
  calibration,
  onMove,
  onRemove
}: {
  start: MapPoint
  end: MapPoint
  labelOffset: MapPoint | null
  bounds: PopupBounds
  view: MapView
  calibration: MapCalibration | null
  onMove?: (offset: MapPoint) => void
  onRemove?: () => void
}) {
  const { ref, width, height } = useElementSize<HTMLDivElement>('border')
  const dragRef = useRef<Drag | null>(null)
  const size = { width, height }
  const endOnScreen = worldToScreen(end, view)
  const place = labelOffset
    ? fitOnMap(endOnScreen.x + labelOffset.x, endOnScreen.y + labelOffset.y, size, bounds)
    : placeBeside(besideTarget(endOnScreen, POINT_RADIUS_PX), size, bounds, BESIDE_GAP_PX)
  const startOnScreen = worldToScreen(start, view)
  const middle = {
    x: (startOnScreen.x + endOnScreen.x) / 2,
    y: (startOnScreen.y + endOnScreen.y) / 2
  }

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!onMove || event.button !== 0) {
      return
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    dragRef.current = {
      pointerX: event.clientX,
      pointerY: event.clientY,
      left: place.left,
      top: place.top
    }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current
    if (!drag || !onMove) {
      return
    }
    const next = fitOnMap(
      drag.left + event.clientX - drag.pointerX,
      drag.top + event.clientY - drag.pointerY,
      size,
      bounds
    )
    onMove({ x: next.left - endOnScreen.x, y: next.top - endOnScreen.y })
  }

  const endDrag = () => {
    dragRef.current = null
  }

  return (
    <>
      {labelOffset && width > 0 ? (
        <svg aria-hidden className="absolute inset-0 size-full overflow-visible text-foreground/50">
          <line
            x1={middle.x}
            y1={middle.y}
            x2={place.left + width / 2}
            y2={place.top + height / 2}
            stroke="currentColor"
            strokeWidth={1}
            strokeDasharray="4 3"
          />
        </svg>
      ) : null}
      <motion.div
        ref={ref}
        className={
          onMove
            ? 'pointer-events-auto absolute flex w-max cursor-grab touch-none items-center gap-1.5 rounded-md border bg-popover py-1 pr-1 pl-2 text-xs text-popover-foreground shadow-md select-none active:cursor-grabbing'
            : 'pointer-events-none absolute w-max rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md'
        }
        style={{ left: place.left, top: place.top, visibility: width > 0 ? 'visible' : 'hidden' }}
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.16, ease: 'easeOut' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <span className="font-mono tabular-nums">
          {formatMapDistance(measureLength([start, end]), calibration)}
        </span>
        {onRemove ? (
          <button
            type="button"
            aria-label="Remove measurement"
            title="Remove measurement"
            className="flex size-5 cursor-pointer items-center justify-center rounded-sm text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/50"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={onRemove}
          >
            <X aria-hidden className="size-3" />
          </button>
        ) : null}
      </motion.div>
    </>
  )
}

export function MeasureLabels({
  measurements,
  draft,
  bounds,
  view,
  calibration
}: {
  measurements: Measurement[]
  // The line being drawn: its start and the cursor.
  draft: MapPoint[]
  bounds: PopupBounds
  view: MapView
  calibration: MapCalibration | null
}) {
  const [draftStart, draftEnd] = draft

  return (
    <>
      {measurements.map((measurement) => (
        <MeasureLabel
          key={measurement.id}
          start={measurement.start}
          end={measurement.end}
          labelOffset={measurement.labelOffset}
          bounds={bounds}
          view={view}
          calibration={calibration}
          onMove={(offset) => useMapMeasureStore.getState().moveLabel(measurement.id, offset)}
          onRemove={() => useMapMeasureStore.getState().remove(measurement.id)}
        />
      ))}
      {draftStart && draftEnd ? (
        <MeasureLabel
          start={draftStart}
          end={draftEnd}
          labelOffset={null}
          bounds={bounds}
          view={view}
          calibration={calibration}
        />
      ) : null}
    </>
  )
}
