import { create } from 'zustand'

import type { MapPoint } from '@/lib/map/map-geometry'

export type ScanArea = { start: MapPoint; end: MapPoint }

type ScanDeleteState = {
  // The map whose scans are being picked, or null when nothing is.
  mapId: string | null
  // Ids of the picked scans.
  selected: Record<string, true>
  // The area being dragged over, in world coordinates.
  area: ScanArea | null
  start: (mapId: string) => void
  toggle: (id: string) => void
  select: (ids: string[]) => void
  setArea: (area: ScanArea | null) => void
  cancel: () => void
}

export const useScanDeleteStore = create<ScanDeleteState>((set) => ({
  mapId: null,
  selected: {},
  area: null,
  start: (mapId) => set({ mapId, selected: {}, area: null }),
  toggle: (id) => {
    set((state) => {
      const { [id]: picked, ...rest } = state.selected
      return { selected: picked ? rest : { ...state.selected, [id]: true } }
    })
  },
  select: (ids) => {
    set((state) => {
      const selected = { ...state.selected }
      for (const id of ids) {
        selected[id] = true
      }
      return { selected }
    })
  },
  setArea: (area) => set({ area }),
  cancel: () => set({ mapId: null, selected: {}, area: null })
}))
