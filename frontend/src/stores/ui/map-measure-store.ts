import { create } from 'zustand'

import type { MapPoint } from '@/lib/map/map-geometry'

const MIN_SEGMENT_PX = 4

export type Measurement = {
  id: string
  start: MapPoint
  end: MapPoint
  // Where its label was dragged: the offset of the label's top-left corner from the end of the
  // line, in pixels of the screen. Null keeps the label beside the end.
  labelOffset: MapPoint | null
}

type MapMeasureState = {
  // A line is being drawn from `start`.
  active: boolean
  start: MapPoint | null
  hover: MapPoint | null
  measurements: Measurement[]
  begin: (point: MapPoint) => void
  addPoint: (point: MapPoint) => void
  setHover: (point: MapPoint | null) => void
  moveLabel: (id: string, offset: MapPoint) => void
  remove: (id: string) => void
  // Stops the line being drawn and keeps the finished ones.
  cancel: () => void
  clear: () => void
}

let nextId = 0

export const useMapMeasureStore = create<MapMeasureState>((set, get) => ({
  active: false,
  start: null,
  hover: null,
  measurements: [],
  begin: (point) => set({ active: true, start: point, hover: null }),
  addPoint: (point) => {
    const { active, start, measurements } = get()
    if (!active || !start) {
      return
    }

    if (Math.hypot(point.x - start.x, point.y - start.y) < MIN_SEGMENT_PX) {
      return
    }

    nextId += 1
    set({
      active: false,
      start: null,
      hover: null,
      measurements: [...measurements, { id: String(nextId), start, end: point, labelOffset: null }]
    })
  },
  setHover: (hover) => set({ hover }),
  moveLabel: (id, offset) => {
    set((state) => ({
      measurements: state.measurements.map((measurement) =>
        measurement.id === id ? { ...measurement, labelOffset: offset } : measurement
      )
    }))
  },
  remove: (id) => {
    set((state) => ({
      measurements: state.measurements.filter((measurement) => measurement.id !== id)
    }))
  },
  cancel: () => set({ active: false, start: null, hover: null }),
  clear: () => set({ active: false, start: null, hover: null, measurements: [] })
}))
