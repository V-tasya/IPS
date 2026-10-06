import { create } from 'zustand'

import type { MapPoint } from '@/stores/ui/map-calibration-store'

const MIN_SEGMENT_PX = 4

type MapMeasureState = {
  active: boolean
  points: MapPoint[]
  hover: MapPoint | null
  begin: (point: MapPoint) => void
  addPoint: (point: MapPoint) => void
  setHover: (point: MapPoint | null) => void
  clear: () => void
}

export function measureLength(points: MapPoint[]) {
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    total += Math.hypot(current.x - previous.x, current.y - previous.y)
  }
  return total
}

export const useMapMeasureStore = create<MapMeasureState>((set, get) => ({
  active: false,
  points: [],
  hover: null,
  begin: (point) => set({ active: true, points: [point], hover: null }),
  addPoint: (point) => {
    const { active, points } = get()
    const last = points[0]
    if (!active || points.length !== 1 || !last) {
      return
    }

    if (Math.hypot(point.x - last.x, point.y - last.y) < MIN_SEGMENT_PX) {
      return
    }

    set({ active: false, points: [last, point], hover: null })
  },
  setHover: (hover) => set({ hover }),
  clear: () => set({ active: false, points: [], hover: null })
}))
