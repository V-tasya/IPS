import type { Stage as KonvaStage } from 'konva/lib/Stage'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { Stage } from 'react-konva'

type MapStageProps = {
  width: number
  height: number
  scale: number
  x: number
  y: number
  stageRef: RefObject<KonvaStage | null>
  onWheelZoom: (pointer: { x: number; y: number }, direction: 1 | -1) => void
  onPanBy: (dx: number, dy: number) => void
  children: ReactNode
}

export function MapStage({
  width,
  height,
  scale,
  x,
  y,
  stageRef,
  onWheelZoom,
  onPanBy,
  children
}: MapStageProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const panRef = useRef({ active: false, lastX: 0, lastY: 0 })
  const onWheelZoomRef = useRef(onWheelZoom)
  const onPanByRef = useRef(onPanBy)

  useEffect(() => {
    onWheelZoomRef.current = onWheelZoom
    onPanByRef.current = onPanBy
  }, [onPanBy, onWheelZoom])

  useEffect(() => {
    const node = containerRef.current
    if (!node) {
      return
    }

    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const rect = node.getBoundingClientRect()
      onWheelZoomRef.current(
        { x: event.clientX - rect.left, y: event.clientY - rect.top },
        event.deltaY < 0 ? 1 : -1
      )
    }

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) {
        return
      }

      event.preventDefault()
      panRef.current = { active: true, lastX: event.clientX, lastY: event.clientY }
      node.style.cursor = 'grabbing'
      try {
        node.setPointerCapture(event.pointerId)
      } catch {
        // Pointer capture can fail if the event is already captured.
      }
    }

    const onPointerMove = (event: PointerEvent) => {
      if (!panRef.current.active) {
        return
      }

      const dx = event.clientX - panRef.current.lastX
      const dy = event.clientY - panRef.current.lastY
      panRef.current.lastX = event.clientX
      panRef.current.lastY = event.clientY
      onPanByRef.current(dx, dy)
    }

    const endPan = (event: PointerEvent) => {
      if (!panRef.current.active) {
        return
      }

      panRef.current.active = false
      node.style.cursor = ''
      if (node.hasPointerCapture(event.pointerId)) {
        node.releasePointerCapture(event.pointerId)
      }
    }

    node.addEventListener('wheel', onWheel, { passive: false, capture: true })
    node.addEventListener('pointerdown', onPointerDown, { capture: true })
    node.addEventListener('pointermove', onPointerMove, { capture: true })
    node.addEventListener('pointerup', endPan, { capture: true })
    node.addEventListener('pointercancel', endPan, { capture: true })

    return () => {
      node.removeEventListener('wheel', onWheel, { capture: true })
      node.removeEventListener('pointerdown', onPointerDown, { capture: true })
      node.removeEventListener('pointermove', onPointerMove, { capture: true })
      node.removeEventListener('pointerup', endPan, { capture: true })
      node.removeEventListener('pointercancel', endPan, { capture: true })
    }
  }, [])

  return (
    <div
      ref={containerRef}
      className="h-full w-full cursor-grab touch-none overscroll-none select-none"
    >
      <Stage ref={stageRef} width={width} height={height} scaleX={scale} scaleY={scale} x={x} y={y}>
        {children}
      </Stage>
    </div>
  )
}
