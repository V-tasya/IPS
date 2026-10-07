import { useCallback, useLayoutEffect, useRef, useState } from 'react'

import { animateNumber } from '@/lib/animate'

export type MapSize = {
  width: number
  height: number
}

export const MIN_MAP_SCALE = 0.1
export const MAX_MAP_SCALE = 8
const FIT_PADDING = 0.92
const ZOOM_FACTOR = 1.15
const ZOOM_BUTTON_MS = 160
const FIT_BUTTON_MS = 230
const CENTER_MS = 420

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
  const scaleRef = useRef(scale)
  const positionRef = useRef(position)
  const cancelMotionRef = useRef<(() => void) | null>(null)
  const worldWidth = world.width
  const worldHeight = world.height
  const viewWidth = view.width
  const viewHeight = view.height

  const stopMotion = useCallback(() => {
    cancelMotionRef.current?.()
    cancelMotionRef.current = null
  }, [])

  const commit = useCallback((nextScale: number, next: { x: number; y: number }) => {
    scaleRef.current = nextScale
    positionRef.current = next
    setScale(nextScale)
    setPosition(next)
  }, [])

  const animateTo = useCallback(
    (targetScale: number, targetX: number, targetY: number, durationMs: number) => {
      stopMotion()
      const fromScale = scaleRef.current
      const from = positionRef.current
      cancelMotionRef.current = animateNumber(0, 1, durationMs, (progress) => {
        commit(fromScale + (targetScale - fromScale) * progress, {
          x: from.x + (targetX - from.x) * progress,
          y: from.y + (targetY - from.y) * progress
        })
      })
    },
    [commit, stopMotion]
  )

  const applyFit = useCallback(() => {
    stopMotion()
    const next = fitMapViewport(
      { width: worldWidth, height: worldHeight },
      { width: viewWidth, height: viewHeight }
    )
    commit(next.scale, { x: next.x, y: next.y })
  }, [commit, stopMotion, viewHeight, viewWidth, worldHeight, worldWidth])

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
      stopMotion()
      const currentScale = scaleRef.current
      const current = positionRef.current
      const factor = direction > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR
      const nextScale = clampScale(currentScale * factor)
      const worldPoint = {
        x: (pointer.x - current.x) / currentScale,
        y: (pointer.y - current.y) / currentScale
      }
      commit(nextScale, {
        x: pointer.x - worldPoint.x * nextScale,
        y: pointer.y - worldPoint.y * nextScale
      })
    },
    [commit, stopMotion]
  )

  const zoomTowardCenter = useCallback(
    (direction: 1 | -1) => {
      if (viewWidth <= 0 || viewHeight <= 0) {
        return
      }

      userMovedRef.current = true
      const currentScale = scaleRef.current
      const current = positionRef.current
      const factor = direction > 0 ? ZOOM_FACTOR : 1 / ZOOM_FACTOR
      const nextScale = clampScale(currentScale * factor)
      const centerX = viewWidth / 2
      const centerY = viewHeight / 2
      const worldX = (centerX - current.x) / currentScale
      const worldY = (centerY - current.y) / currentScale
      animateTo(
        nextScale,
        centerX - worldX * nextScale,
        centerY - worldY * nextScale,
        ZOOM_BUTTON_MS
      )
    },
    [animateTo, viewHeight, viewWidth]
  )

  const panBy = useCallback(
    (dx: number, dy: number) => {
      stopMotion()
      userMovedRef.current = true
      const current = positionRef.current
      commit(scaleRef.current, { x: current.x + dx, y: current.y + dy })
    },
    [commit, stopMotion]
  )

  const centerOn = useCallback(
    (worldX: number, worldY: number) => {
      if (viewWidth <= 0 || viewHeight <= 0) {
        return
      }

      userMovedRef.current = true
      const currentScale = scaleRef.current
      animateTo(
        currentScale,
        viewWidth / 2 - worldX * currentScale,
        viewHeight / 2 - worldY * currentScale,
        CENTER_MS
      )
    },
    [animateTo, viewHeight, viewWidth]
  )

  const fit = useCallback(() => {
    const next = fitMapViewport(
      { width: worldWidth, height: worldHeight },
      { width: viewWidth, height: viewHeight }
    )
    userMovedRef.current = false
    animateTo(next.scale, next.x, next.y, FIT_BUTTON_MS)
  }, [animateTo, viewHeight, viewWidth, worldHeight, worldWidth])

  return {
    scale,
    position,
    zoomAt,
    zoomTowardCenter,
    panBy,
    centerOn,
    fit
  }
}
