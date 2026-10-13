import { useSelectionStore } from '@/stores/data/selection-store'

export function useSelection() {
  const selectedMapId = useSelectionStore((state) => state.selectedMapId)
  const selectedDeviceId = useSelectionStore((state) => state.selectedDeviceId)
  const selectMap = useSelectionStore((state) => state.selectMap)
  const selectDevice = useSelectionStore((state) => state.selectDevice)

  return { selectedMapId, selectedDeviceId, selectMap, selectDevice }
}
