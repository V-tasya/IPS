import { create } from 'zustand'

import type { MapPoint } from '@/lib/map/map-geometry'

type DrawnMarkerState = {
  // Where each device marker is drawn right now, in world coordinates. While a tag glides to its
  // new position, this is where it is on the way, so a box beside it can move with it.
  positions: Record<string, MapPoint>
  setDrawn: (id: string, point: MapPoint) => void
  clearDrawn: (id: string) => void
}

export const useDrawnMarkerStore = create<DrawnMarkerState>((set) => ({
  positions: {},
  setDrawn: (id, point) => {
    set((state) => ({ positions: { ...state.positions, [id]: point } }))
  },
  clearDrawn: (id) => {
    set((state) => {
      const { [id]: _, ...positions } = state.positions
      return { positions }
    })
  }
}))
