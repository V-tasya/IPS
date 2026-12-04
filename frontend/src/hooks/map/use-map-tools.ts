import { useCallback, useEffect, useRef } from 'react'

import type { MapPoint } from '@/lib/map/map-geometry'
import { getMapSourceKey, type MapSource } from '@/stores/data/floor-plan-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useMapMeasureStore } from '@/stores/ui/map-measure-store'

export type MapScaleStatus = 'unset' | 'picking' | 'ready' | 'set'

// Setting the scale and measuring a distance: both are drawn by clicking points on the map.
export function useMapTools(
  source: MapSource,
  toWorld: (point: MapPoint | null) => MapPoint | null
) {
  const picking = useMapCalibrationStore((state) => state.picking)
  const calibrationStart = useMapCalibrationStore((state) => state.start)
  const calibrationEnd = useMapCalibrationStore((state) => state.end)
  const calibrationHover = useMapCalibrationStore((state) => state.hover)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const measuring = useMapMeasureStore((state) => state.active)
  const measureStart = useMapMeasureStore((state) => state.start)
  const measureHover = useMapMeasureStore((state) => state.hover)
  const measurements = useMapMeasureStore((state) => state.measurements)
  const sourceKey = getMapSourceKey(source)
  const sourceKeyRef = useRef(sourceKey)

  useEffect(() => {
    if (sourceKeyRef.current === sourceKey) {
      return
    }

    sourceKeyRef.current = sourceKey
    useMapCalibrationStore.getState().reset()
    useMapMeasureStore.getState().clear()
    if (source.kind === 'image' && source.metersPerPixel !== null) {
      useMapCalibrationStore.getState().setScale(source.metersPerPixel)
    }
  }, [source, sourceKey])

  useEffect(() => {
    if (!measuring) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        useMapMeasureStore.getState().cancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [measuring])

  const onPointerMove = useCallback(
    (point: MapPoint | null) => {
      const worldPoint = toWorld(point)
      const calibrationStore = useMapCalibrationStore.getState()
      if (calibrationStore.picking && calibrationStore.start) {
        calibrationStore.setHover(worldPoint)
      } else if (calibrationStore.hover) {
        calibrationStore.setHover(null)
      }

      const measureStore = useMapMeasureStore.getState()
      if (measureStore.active && measureStore.start) {
        measureStore.setHover(worldPoint)
      } else if (measureStore.hover) {
        measureStore.setHover(null)
      }
    },
    [toWorld]
  )

  const onCalibratePointerDown = useCallback(
    (point: MapPoint) => {
      const worldPoint = toWorld(point)
      if (worldPoint) {
        useMapCalibrationStore.getState().placePoint(worldPoint)
      }
    },
    [toWorld]
  )

  const onMeasurePointerDown = useCallback(
    (point: MapPoint) => {
      const worldPoint = toWorld(point)
      if (worldPoint) {
        useMapMeasureStore.getState().addPoint(worldPoint)
      }
    },
    [toWorld]
  )

  const beginMeasure = useCallback(
    (point: MapPoint | null) => {
      const worldPoint = toWorld(point)
      if (!worldPoint) {
        return
      }

      useMapCalibrationStore.getState().cancel()
      useMapMeasureStore.getState().begin(worldPoint)
    },
    [toWorld]
  )

  const clearMeasure = useCallback(() => {
    useMapMeasureStore.getState().clear()
  }, [])

  const rubberEnd = calibrationEnd ?? (picking ? calibrationHover : null)
  const scaleStatus: MapScaleStatus = picking
    ? 'picking'
    : calibrationStart && calibrationEnd
      ? 'ready'
      : calibration
        ? 'set'
        : 'unset'

  return {
    picking,
    measuring,
    calibration,
    scaleStatus,
    calibrationSegment:
      calibrationStart && rubberEnd ? { start: calibrationStart, end: rubberEnd } : null,
    hasMeasurement: measuring || measurements.length > 0,
    measurements,
    // The line being drawn: its start and, once the cursor moved, the cursor.
    measureDraft: measureStart
      ? measureHover
        ? [measureStart, measureHover]
        : [measureStart]
      : [],
    onPointerMove,
    onCalibratePointerDown,
    onMeasurePointerDown,
    beginMeasure,
    clearMeasure
  }
}
