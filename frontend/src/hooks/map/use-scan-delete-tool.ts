import { useEffect } from 'react'

import { useActiveMap } from '@/hooks/api/use-maps'
import type { HeatmapSamplePoint } from '@/lib/heatmap/heatmap-samples'
import {
  nearestPoint,
  toWorldPoint,
  unitToWorld,
  type MapPoint,
  type MapView
} from '@/lib/map/map-geometry'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useMapMeasureStore } from '@/stores/ui/map-measure-store'
import { useScanDeleteStore } from '@/stores/ui/scan-delete-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

// How far from a dot a click or a finger may land and still pick it, in pixels of the screen.
const PICK_RADIUS_PX = 12

// Picking the scans to delete on the map: a click picks or unpicks a dot, a drag picks every dot
// in its rectangle. Escape, another map or a scale or measurement started ends it.
export function useScanDeleteTool(view: MapView, scanPoints: HeatmapSamplePoint[]) {
  const { map } = useActiveMap()
  const mapId = map?.id ?? ''
  const active = useScanDeleteStore((state) => state.mapId !== null && state.mapId === mapId)
  const calibrating = useMapCalibrationStore((state) => state.picking)
  const measuring = useMapMeasureStore((state) => state.active)
  const dotSize = useSettingsStore((state) => state.scanPoints.size)

  useEffect(() => {
    const state = useScanDeleteStore.getState()
    if (state.mapId !== null && (state.mapId !== mapId || calibrating || measuring)) {
      state.cancel()
    }
  }, [calibrating, mapId, measuring])

  useEffect(() => {
    if (!active) {
      return
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        useScanDeleteStore.getState().cancel()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [active])

  const area = (start: MapPoint, end: MapPoint) => {
    const from = toWorldPoint(start, view)
    const to = toWorldPoint(end, view)
    return from && to ? { start: from, end: to } : null
  }

  return {
    active,
    onClick: (point: MapPoint) => {
      const world = toWorldPoint(point, view)
      const radius = Math.max(dotSize, PICK_RADIUS_PX / view.scale)
      const sample = world ? nearestPoint(scanPoints, world, view.world, radius) : null
      if (sample) {
        useScanDeleteStore.getState().toggle(sample.id)
      }
    },
    onAreaChange: (start: MapPoint, end: MapPoint) => {
      useScanDeleteStore.getState().setArea(area(start, end))
    },
    onAreaEnd: (start: MapPoint, end: MapPoint) => {
      const { select, setArea } = useScanDeleteStore.getState()
      const rect = area(start, end)
      setArea(null)
      if (!rect) {
        return
      }
      const left = Math.min(rect.start.x, rect.end.x)
      const right = Math.max(rect.start.x, rect.end.x)
      const top = Math.min(rect.start.y, rect.end.y)
      const bottom = Math.max(rect.start.y, rect.end.y)
      select(
        scanPoints
          .filter((sample) => {
            const { x, y } = unitToWorld(sample, view.world)
            return x >= left && x <= right && y >= top && y <= bottom
          })
          .map((sample) => sample.id)
      )
    }
  }
}
