import { create } from 'zustand'

export type MapLengthUnit = 'm' | 'ft'

export type MapPoint = {
  x: number
  y: number
}

export type MapCalibration = {
  metersPerPixel: number
  unit: MapLengthUnit
  length: number
}

const METERS_PER_FOOT = 0.3048
const MIN_SEGMENT_PX = 4

type MapCalibrationState = {
  picking: boolean
  start: MapPoint | null
  end: MapPoint | null
  hover: MapPoint | null
  calibration: MapCalibration | null
  begin: () => void
  cancel: () => void
  placePoint: (point: MapPoint) => void
  setHover: (point: MapPoint | null) => void
  apply: (length: number, unit: MapLengthUnit) => boolean
  clearScale: () => void
  setScale: (metersPerPixel: number) => void
  reset: () => void
}

export const useMapCalibrationStore = create<MapCalibrationState>((set, get) => ({
  picking: false,
  start: null,
  end: null,
  hover: null,
  calibration: null,
  begin: () => set({ picking: true, start: null, end: null, hover: null }),
  cancel: () => set({ picking: false, start: null, end: null, hover: null }),
  placePoint: (point) => {
    const { picking, start } = get()
    if (!picking) {
      return
    }

    if (!start) {
      set({ start: point, end: null })
      return
    }

    if (Math.hypot(point.x - start.x, point.y - start.y) < MIN_SEGMENT_PX) {
      return
    }

    set({ end: point, picking: false, hover: null })
  },
  setHover: (hover) => set({ hover }),
  apply: (length, unit) => {
    const { start, end } = get()
    if (!start || !end || !Number.isFinite(length) || length <= 0) {
      return false
    }

    const distance = Math.hypot(end.x - start.x, end.y - start.y)
    if (distance <= 0) {
      return false
    }

    const meters = unit === 'ft' ? length * METERS_PER_FOOT : length
    set({
      calibration: { metersPerPixel: meters / distance, unit, length },
      picking: false,
      start: null,
      end: null,
      hover: null
    })
    return true
  },
  clearScale: () => set({ calibration: null }),
  setScale: (metersPerPixel) => set({ calibration: { metersPerPixel, unit: 'm', length: 1 } }),
  reset: () =>
    set({
      picking: false,
      start: null,
      end: null,
      hover: null,
      calibration: null
    })
}))
