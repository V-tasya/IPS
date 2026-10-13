import { useCallback } from 'react'

import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useMapMeasureStore } from '@/stores/ui/map-measure-store'

export function useStartCalibration() {
  const begin = useMapCalibrationStore((state) => state.begin)
  const clearMeasure = useMapMeasureStore((state) => state.clear)

  return useCallback(() => {
    clearMeasure()
    begin()
  }, [begin, clearMeasure])
}
