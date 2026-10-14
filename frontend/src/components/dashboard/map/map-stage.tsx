import type { Node as KonvaNode } from 'konva/lib/Node'
import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Stage } from 'react-konva'

import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import type { MapPoint } from '@/lib/map/map-geometry'
import { cn } from '@/lib/utils'

const DRAG_THRESHOLD_PX = 4

export type MapStageHandlers = {
  onWheelZoom: (pointer: MapPoint, direction: 1 | -1) => void
  onPanBy: (dx: number, dy: number) => void
  onDevicePointerDown: (id: string) => 'armed' | 'select'
  onDeviceClick: (id: string) => void
  onBackgroundClick: () => void
  onDeviceDragBy: (dx: number, dy: number) => void
  onDeviceDragEnd: () => void
  onMapPointer: (point: MapPoint | null) => void
  onCalibratePointerDown: (point: MapPoint) => void
  onMeasurePointerDown: (point: MapPoint) => void
  onContextMenuPoint: (point: MapPoint) => void
}

type MapStageProps = {
  width: number
  height: number
  scale: number
  x: number
  y: number
  stageRef: RefObject<KonvaStage | null>
  handlers: MapStageHandlers
  calibrating: boolean
  measuring: boolean
  contextMenu: ReactNode
  children: ReactNode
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

export function MapStage({
  width,
  height,
  scale,
  x,
  y,
  stageRef,
  handlers,
  calibrating,
  measuring,
  contextMenu,
  children
}: MapStageProps) {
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
  const latestRef = useRef({ handlers, calibrating, measuring })

  useEffect(() => {
    latestRef.current = { handlers, calibrating, measuring }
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
      latestRef.current.handlers.onWheelZoom(point, event.deltaY < 0 ? 1 : -1)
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

      if (latestRef.current.calibrating || latestRef.current.measuring) {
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
      if (panRef.current.active || dragRef.current.active) {
        return
      }

      latestRef.current.handlers.onMapPointer(null)
    }

    const endGesture = (event: PointerEvent) => {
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
        latestRef.current.handlers.onBackgroundClick()
      }
    }

    node.addEventListener('wheel', onWheel, { passive: false, capture: true })
    node.addEventListener('pointerdown', onPointerDown, { capture: true })
    node.addEventListener('pointermove', onPointerMove, { capture: true })
    node.addEventListener('pointerup', endGesture, { capture: true })
    node.addEventListener('pointercancel', endGesture, { capture: true })
    node.addEventListener('pointerleave', onPointerLeave)

    return () => {
      node.removeEventListener('wheel', onWheel, { capture: true })
      node.removeEventListener('pointerdown', onPointerDown, { capture: true })
      node.removeEventListener('pointermove', onPointerMove, { capture: true })
      node.removeEventListener('pointerup', endGesture, { capture: true })
      node.removeEventListener('pointercancel', endGesture, { capture: true })
      node.removeEventListener('pointerleave', onPointerLeave)
    }
  }, [stageRef])

  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>
        <div
          ref={containerRef}
          className={cn(
            'h-full w-full touch-none overscroll-none select-none',
            calibrating || measuring ? 'cursor-crosshair' : 'cursor-grab'
          )}
          onContextMenu={(event) => {
            const rect = event.currentTarget.getBoundingClientRect()
            handlers.onContextMenuPoint({
              x: event.clientX - rect.left,
              y: event.clientY - rect.top
            })
          }}
        >
          <Stage
            ref={stageRef}
            width={width}
            height={height}
            scaleX={scale}
            scaleY={scale}
            x={x}
            y={y}
          >
            {children}
          </Stage>
        </div>
      </ContextMenuTrigger>
      {contextMenu}
    </ContextMenu>
  )
}
