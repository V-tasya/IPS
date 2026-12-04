import { useCallback } from 'react'

import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'
import { useMapMeasureStore } from '@/stores/ui/map-measure-store'

export function useStartCalibration() {
  const begin = useMapCalibrationStore((state) => state.begin)
  const cancelMeasure = useMapMeasureStore((state) => state.cancel)

  return useCallback(() => {
    cancelMeasure()
    begin()
  }, [begin, cancelMeasure])
}
