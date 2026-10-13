import { create } from 'zustand'

import type { UnitPoint } from '@/lib/map/device-position'

type DevicePositionState = {
  ping: { id: string; token: number } | null
  // Where the user moved an anchor. Not saved to the API yet.
  positions: Record<string, UnitPoint>
  pingDevice: (id: string) => void
  setPosition: (id: string, point: UnitPoint) => void
}

export const useDevicePositionStore = create<DevicePositionState>((set) => ({
  ping: null,
  positions: {},
  pingDevice: (id) => {
    set((state) => ({ ping: { id, token: (state.ping?.token ?? 0) + 1 } }))
  },
  setPosition: (id, point) => {
    set((state) => ({ positions: { ...state.positions, [id]: point } }))
  }
}))
