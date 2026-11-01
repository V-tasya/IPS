import { create } from 'zustand'

import type { UnitPoint } from '@/lib/map/device-position'

type DevicePositionState = {
  ping: { id: string; token: number } | null
  // Where the user moved an anchor, until the API has saved it.
  positions: Record<string, UnitPoint>
  pingDevice: (id: string) => void
  setPosition: (id: string, point: UnitPoint) => void
  // Leaves a position alone if the anchor has moved on from the one that was saved.
  clearPosition: (id: string, point: UnitPoint) => void
}

export const useDevicePositionStore = create<DevicePositionState>((set) => ({
  ping: null,
  positions: {},
  pingDevice: (id) => {
    set((state) => ({ ping: { id, token: (state.ping?.token ?? 0) + 1 } }))
  },
  setPosition: (id, point) => {
    set((state) => ({ positions: { ...state.positions, [id]: point } }))
  },
  clearPosition: (id, point) => {
    set((state) => {
      if (state.positions[id] !== point) {
        return state
      }

      const positions = { ...state.positions }
      delete positions[id]
      return { positions }
    })
  }
}))
