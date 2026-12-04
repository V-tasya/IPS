import type { Node as KonvaNode } from 'konva/lib/Node'
import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { useCallback, useEffect, useRef, type RefObject } from 'react'

import type { MapPoint } from '@/lib/map/map-geometry'

const DRAG_THRESHOLD_PX = 4
// How much the map zooms for a pixel of wheel movement: a notch of a mouse wheel (about 100 px)
// zooms by about 15%. A touchpad sends many small movements instead, so it zooms smoothly.
const ZOOM_PER_PIXEL = Math.log(1.15) / 100
// A pinch on a touchpad arrives as a wheel with Ctrl held, and with much smaller movements.
const PINCH_BOOST = 8
// One event zooms by at most this much, for wheels that report big jumps.
const MAX_ZOOM_STEP = Math.log(1.3)

// Lines and pages of a wheel in pixels, as most mice report them.
function wheelPixels(event: WheelEvent, pageHeight: number) {
  if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) {
    return event.deltaY * 16
  }
  return event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? event.deltaY * pageHeight : event.deltaY
}
const MENU_CLOSED_SYNC_MS = 120

export type MapGestureHandlers = {
  onWheelZoom: (pointer: MapPoint, factor: number) => void
  onPanBy: (dx: number, dy: number) => void
  onDevicePointerDown: (id: string) => 'armed' | 'select'
  onDeviceClick: (id: string) => void
  onBackgroundClick: (point: MapPoint) => void
  onDeviceDragBy: (dx: number, dy: number) => void
  onDeviceDragEnd: () => void
  onMapPointer: (point: MapPoint | null) => void
  onCalibratePointerDown: (point: MapPoint) => void
  onMeasurePointerDown: (point: MapPoint) => void
  onScanPick: (point: MapPoint) => void
  onScanAreaChange: (start: MapPoint, end: MapPoint) => void
  onScanAreaEnd: (start: MapPoint, end: MapPoint) => void
  onContextMenuPoint: (point: MapPoint) => void
}

type MapGestureOptions = {
  handlers: MapGestureHandlers
  calibrating: boolean
  measuring: boolean
  // Picking scans to delete: a drag selects an area instead of panning.
  pickingScans: boolean
}

function findAttr(node: KonvaNode | null, name: string) {
  let current = node
  while (current) {
    const value = current.getAttr(name)
    if (typeof value === 'string' && value.length > 0) {
      return value
    }

    current = current.getParent()
  }

  return null
}

// Panning, zooming, clicking and dragging devices on the element the returned ref is put on.
// `onMenuOpenChange` goes to the context menu: while it is open the map has no pointer, and when it
// closes the map learns where the pointer is without waiting for it to move.
export function useMapGestures(
  stageRef: RefObject<KonvaStage | null>,
  { handlers, calibrating, measuring, pickingScans }: MapGestureOptions
) {
  const containerRef = useRef<HTMLDivElement>(null)
  const panRef = useRef({ active: false, moved: false, startX: 0, startY: 0, lastX: 0, lastY: 0 })
  const dragRef = useRef({
    active: false,
    moved: false,
    id: '',
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0
  })
  // The pointer listeners are attached once and read what the last render passed.
  const areaRef = useRef({ active: false, moved: false, start: { x: 0, y: 0 } })
  const latestRef = useRef({ handlers, calibrating, measuring, pickingScans })
  // Where the pointer last was anywhere on the page, in client pixels.
  const pointerRef = useRef<MapPoint | null>(null)
  const syncTimerRef = useRef<number | undefined>(undefined)

  useEffect(() => {
    latestRef.current = { handlers, calibrating, measuring, pickingScans }
  })

  useEffect(() => {
    const node = containerRef.current
    if (!node) {
      return
    }

    const localPoint = (event: PointerEvent | WheelEvent) => {
      const rect = node.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const point = localPoint(event)
      const pixels = wheelPixels(event, node.clientHeight)
      const step = -pixels * ZOOM_PER_PIXEL * (event.ctrlKey ? PINCH_BOOST : 1)
      latestRef.current.handlers.onWheelZoom(
        point,
        Math.exp(Math.max(-MAX_ZOOM_STEP, Math.min(MAX_ZOOM_STEP, step)))
      )
    }

    const capturePointer = (event: PointerEvent) => {
      try {
        node.setPointerCapture(event.pointerId)
      } catch {
        // Pointer capture can fail if the event is already captured.
      }
    }

    const releasePointer = (event: PointerEvent) => {
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId)
      }
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      const point = localPoint(event)
      if (latestRef.current.calibrating) {
        latestRef.current.handlers.onCalibratePointerDown(point)
        node.style.cursor = 'crosshair'
        return
      }

      if (latestRef.current.measuring) {
        latestRef.current.handlers.onMeasurePointerDown(point)
        node.style.cursor = 'crosshair'
        return
      }

      if (latestRef.current.pickingScans) {
        areaRef.current = { active: true, moved: false, start: point }
        node.style.cursor = 'crosshair'
        capturePointer(event)
        return
      }

      const hit = stageRef.current?.getIntersection(point) ?? null
      const deviceId = findAttr(hit, 'deviceId')
      if (deviceId) {
        const action = latestRef.current.handlers.onDevicePointerDown(deviceId)
        if (action === 'armed') {
          dragRef.current = {
            active: true,
            moved: false,
            id: deviceId,
            startX: event.clientX,
            startY: event.clientY,
            lastX: event.clientX,
            lastY: event.clientY
          }
          node.style.cursor = 'pointer'
          capturePointer(event)
        } else {
          node.style.cursor = 'pointer'
        }
        return
      }

      panRef.current = {
        active: true,
        moved: false,
        startX: event.clientX,
        startY: event.clientY,
        lastX: event.clientX,
        lastY: event.clientY
      }
      node.style.cursor = 'grabbing'
      capturePointer(event)
    }

    const onPointerMove = (event: PointerEvent) => {
      const point = localPoint(event)
      latestRef.current.handlers.onMapPointer(point)

      if (areaRef.current.active) {
        const { start } = areaRef.current
        if (Math.hypot(point.x - start.x, point.y - start.y) >= DRAG_THRESHOLD_PX) {
          areaRef.current.moved = true
        }
        if (areaRef.current.moved) {
          latestRef.current.handlers.onScanAreaChange(start, point)
        }
        return
      }

      const latest = latestRef.current
      if (latest.calibrating || latest.measuring || latest.pickingScans) {
        node.style.cursor = 'crosshair'
        return
      }

      if (dragRef.current.active) {
        const travel = Math.hypot(
          event.clientX - dragRef.current.startX,
          event.clientY - dragRef.current.startY
        )
        if (!dragRef.current.moved && travel < DRAG_THRESHOLD_PX) {
          return
        }

        dragRef.current.moved = true
        node.style.cursor = 'grabbing'
        const dx = event.clientX - dragRef.current.lastX
        const dy = event.clientY - dragRef.current.lastY
        dragRef.current.lastX = event.clientX
        dragRef.current.lastY = event.clientY
        latestRef.current.handlers.onDeviceDragBy(dx, dy)
        return
      }

      if (panRef.current.active) {
        const travel = Math.hypot(
          event.clientX - panRef.current.startX,
          event.clientY - panRef.current.startY
        )
        if (travel >= DRAG_THRESHOLD_PX) {
          panRef.current.moved = true
        }

        const dx = event.clientX - panRef.current.lastX
        const dy = event.clientY - panRef.current.lastY
        panRef.current.lastX = event.clientX
        panRef.current.lastY = event.clientY
        latestRef.current.handlers.onPanBy(dx, dy)
        return
      }

      const hover = stageRef.current?.getIntersection(point) ?? null
      node.style.cursor = findAttr(hover, 'deviceId') ? 'pointer' : ''
    }

    const onPointerLeave = () => {
      if (panRef.current.active || dragRef.current.active || areaRef.current.active) {
        return
      }

      latestRef.current.handlers.onMapPointer(null)
    }

    const endGesture = (event: PointerEvent) => {
      if (areaRef.current.active) {
        const { start, moved } = areaRef.current
        areaRef.current.active = false
        releasePointer(event)
        if (moved) {
          latestRef.current.handlers.onScanAreaEnd(start, localPoint(event))
        } else if (event.type === 'pointerup') {
          latestRef.current.handlers.onScanPick(start)
        }
        return
      }

      if (dragRef.current.active) {
        const clicked = !dragRef.current.moved
        const id = dragRef.current.id
        dragRef.current.active = false
        node.style.cursor = ''
        releasePointer(event)
        latestRef.current.handlers.onDeviceDragEnd()
        if (clicked) {
          latestRef.current.handlers.onDeviceClick(id)
        }
        return
      }

      if (!panRef.current.active) {
        return
      }

      panRef.current.active = false
      node.style.cursor = ''
      releasePointer(event)
      if (!panRef.current.moved && event.type === 'pointerup') {
        latestRef.current.handlers.onBackgroundClick(localPoint(event))
      }
    }

    const trackPointer = (event: PointerEvent) => {
      pointerRef.current = { x: event.clientX, y: event.clientY }
    }

    window.addEventListener('pointermove', trackPointer, { capture: true, passive: true })
    window.addEventListener('pointerdown', trackPointer, { capture: true, passive: true })
    node.addEventListener('wheel', onWheel, { passive: false, capture: true })
    node.addEventListener('pointerdown', onPointerDown, { capture: true })
    node.addEventListener('pointermove', onPointerMove, { capture: true })
    node.addEventListener('pointerup', endGesture, { capture: true })
    node.addEventListener('pointercancel', endGesture, { capture: true })
    node.addEventListener('pointerleave', onPointerLeave)

    return () => {
      window.removeEventListener('pointermove', trackPointer, { capture: true })
      window.removeEventListener('pointerdown', trackPointer, { capture: true })
      node.removeEventListener('wheel', onWheel, { capture: true })
      node.removeEventListener('pointerdown', onPointerDown, { capture: true })
      node.removeEventListener('pointermove', onPointerMove, { capture: true })
      node.removeEventListener('pointerup', endGesture, { capture: true })
      node.removeEventListener('pointercancel', endGesture, { capture: true })
      node.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [stageRef])

  useEffect(() => () => window.clearTimeout(syncTimerRef.current), [])

  const syncPointer = useCallback(() => {
    const node = containerRef.current
    const pointer = pointerRef.current
    if (!node || !pointer) {
      return
    }

    const rect = node.getBoundingClientRect()
    const inside =
      pointer.x >= rect.left &&
      pointer.x <= rect.right &&
      pointer.y >= rect.top &&
      pointer.y <= rect.bottom
    latestRef.current.handlers.onMapPointer(
      inside ? { x: pointer.x - rect.left, y: pointer.y - rect.top } : null
    )
  }, [])

  const onMenuOpenChange = useCallback(
    (open: boolean) => {
      window.clearTimeout(syncTimerRef.current)
      if (open) {
        latestRef.current.handlers.onMapPointer(null)
        return
      }

      syncTimerRef.current = window.setTimeout(syncPointer, MENU_CLOSED_SYNC_MS)
    },
    [syncPointer]
  )

  return { containerRef, onMenuOpenChange }
}
