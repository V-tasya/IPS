import type { Stage as KonvaStage } from 'konva/lib/Stage'
import type { ReactNode, RefObject } from 'react'
import { Stage } from 'react-konva'

import { ContextMenu, ContextMenuTrigger } from '@/components/ui/context-menu'
import { useMapGestures, type MapGestureHandlers } from '@/hooks/map/use-map-gestures'
import { cn } from '@/lib/utils'

type MapStageProps = {
  width: number
  height: number
  scale: number
  x: number
  y: number
  stageRef: RefObject<KonvaStage | null>
  handlers: MapGestureHandlers
  calibrating: boolean
  measuring: boolean
  pickingScans: boolean
  contextMenu: ReactNode
  children: ReactNode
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
  pickingScans,
  contextMenu,
  children
}: MapStageProps) {
  const { containerRef, onMenuOpenChange } = useMapGestures(stageRef, {
    handlers,
    calibrating,
    measuring,
    pickingScans
  })

  return (
    <ContextMenu onOpenChange={onMenuOpenChange}>
      <ContextMenuTrigger asChild>
        <div
          ref={containerRef}
          className={cn(
            'h-full w-full touch-none overscroll-none select-none',
            calibrating || measuring || pickingScans ? 'cursor-crosshair' : 'cursor-grab'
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
