import { useCallback, useLayoutEffect, useRef, useState } from 'react'

export type MapSize = {
  width: number
  height: number
}

export const MIN_MAP_SCALE = 0.1
export const MAX_MAP_SCALE = 8
const FIT_PADDING = 0.92
const ZOOM_FACTOR = 1.15

function clampScale(scale: number) {
  return Math.min(MAX_MAP_SCALE, Math.max(MIN_MAP_SCALE, scale))
}

export function fitMapViewport(world: MapSize, view: MapSize) {
  if (world.width <= 0 || world.height <= 0 || view.width <= 0 || view.height <= 0) {
    return { scale: 1, x: 0, y: 0 }
  }

  const scale = clampScale(
    Math.min(view.width / world.width, view.height / world.height) * FIT_PADDING
  )

  return {
    scale,
    x: (view.width - world.width * scale) / 2,
    y: (view.height - world.height * scale) / 2
  }
}

export function useMapViewport(world: MapSize, view: MapSize, sourceKey: string) {
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const userMovedRef = useRef(false)
  const previousSourceKeyRef = useRef(sourceKey)
  const worldWidth = world.width
  const worldHeight = world.height
  const viewWidth = view.width
  const viewHeight = view.height

  const applyFit = useCallback(() => {
    const next = fitMapViewport(
      { width: worldWidth, height: worldHeight },
      { width: viewWidth, height: viewHeight }
    )
    setScale(next.scale)
    setPosition({ x: next.x, y: next.y })
  }, [worldWidth, worldHeight, viewWidth, viewHeight])

  useLayoutEffect(() => {
    if (previousSourceKeyRef.current !== sourceKey) {
      previousSourceKeyRef.current = sourceKey
      userMovedRef.current = false
    }

    if (!userMovedRef.current) {
      applyFit()
    }
  }, [applyFit, sourceKey])

  const zoomAt = useCallback(
    (pointer: { x: number; y: number }, direction: 1 | -1) => {
      userMovedRef.current = true
      const factor = direction > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR
      const nextScale = clampScale(scale * factor)
      const worldPoint = {
        x: (pointer.x - position.x) / scale,
        y: (pointer.y - position.y) / scale
      }

      setScale(nextScale)
      setPosition({
        x: pointer.x - worldPoint.x * nextScale,
        y: pointer.y - worldPoint.y * nextScale
      })
    },
    [position.x, position.y, scale]
  )

  const zoomTowardCenter = useCallback(
    (direction: 1 | -1) => {
      zoomAt({ x: viewWidth / 2, y: viewHeight / 2 }, direction)
    },
    [viewWidth, viewHeight, zoomAt]
  )

  const panBy = useCallback((dx: number, dy: number) => {
    userMovedRef.current = true
    setPosition((current) => ({ x: current.x + dx, y: current.y + dy }))
  }, [])

  const fit = useCallback(() => {
    userMovedRef.current = false
    applyFit()
  }, [applyFit])

  return {
    scale,
    position,
    zoomAt,
    zoomTowardCenter,
    panBy,
    fit
  }
}
