import type { Group } from 'konva/lib/Group'
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'

import { animateNumber } from '@/lib/animate'
import type { MapPoint } from '@/lib/map/map-geometry'
import { averageInterval, motionDuration } from '@/lib/map/marker-motion'
import { useDrawnMarkerStore } from '@/stores/ui/drawn-marker-store'

type Motion = {
  x: number | null
  y: number | null
  frame: string
  movedAt: number | null
  average: number | null
  stop: () => void
}

// Puts the marker group of device `id` at (x, y). With `smooth`, it glides there over about the
// time between its last moves instead of jumping. A new `frame` (another map size) always jumps.
// Where the marker is drawn goes to useDrawnMarkerStore, so the box beside it moves along.
export function useMarkerMotion(
  group: RefObject<Group | null>,
  id: string,
  x: number,
  y: number,
  smooth: boolean,
  frame: string
) {
  const motion = useRef<Motion>({
    x: null,
    y: null,
    frame,
    movedAt: null,
    average: null,
    stop: () => {}
  })

  useLayoutEffect(() => {
    const node = group.current
    if (!node) {
      return
    }

    const draw = (point: MapPoint) => {
      node.position(point)
      useDrawnMarkerStore.getState().setDrawn(id, point)
    }

    const state = motion.current
    if (state.x === x && state.y === y) {
      if (!smooth) {
        state.stop()
        draw({ x, y })
      }
      return
    }

    const now = performance.now()
    const sameFrame = state.frame === frame
    state.average = averageInterval(
      state.average,
      state.movedAt === null ? null : now - state.movedAt
    )
    Object.assign(state, { x, y, frame, movedAt: now })
    state.stop()

    if (!smooth || !sameFrame || state.average === null) {
      draw({ x, y })
      return
    }

    const from = node.position()
    state.stop = animateNumber(
      0,
      1,
      motionDuration(state.average),
      (progress) => {
        draw({ x: from.x + (x - from.x) * progress, y: from.y + (y - from.y) * progress })
      },
      undefined,
      'linear'
    )
  }, [group, id, x, y, smooth, frame])

  useEffect(() => {
    const state = motion.current
    return () => {
      state.stop()
      useDrawnMarkerStore.getState().clearDrawn(id)
    }
  }, [id])
}
