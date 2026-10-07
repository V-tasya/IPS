import { create } from 'zustand'

import { getMapDevice } from '@/lib/map/devices'

export type DevicePoint = {
  nx: number
  ny: number
}

type DeviceSelectionState = {
  selectedId: string | null
  ping: { id: string; token: number } | null
  positions: Record<string, DevicePoint>
  select: (id: string | null) => void
  pingDevice: (id: string) => void
  moveBy: (id: string, dnx: number, dny: number) => void
  placeAt: (id: string, nx: number, ny: number) => void
}

function clampUnit(value: number) {
  return Math.min(1, Math.max(0, value))
}

export function devicePosition(
  id: string,
  positions: Record<string, DevicePoint>
): DevicePoint | null {
  const device = getMapDevice(id)
  if (!device) {
    return null
  }

  return positions[id] ?? { nx: device.nx, ny: device.ny }
}

export const useDeviceSelectionStore = create<DeviceSelectionState>((set) => ({
  selectedId: null,
  ping: null,
  positions: {},
  select: (id) => {
    set({ selectedId: id })
  },
  pingDevice: (id) => {
    set((state) => ({
      selectedId: id,
      ping: { id, token: (state.ping?.token ?? 0) + 1 }
    }))
  },
  moveBy: (id, dnx, dny) => {
    set((state) => {
      const current = devicePosition(id, state.positions)
      if (!current) {
        return state
      }

      return {
        positions: {
          ...state.positions,
          [id]: {
            nx: clampUnit(current.nx + dnx),
            ny: clampUnit(current.ny + dny)
          }
        }
      }
    })
  },
  placeAt: (id, nx, ny) => {
    if (!getMapDevice(id)) {
      return
    }

    set((state) => ({
      selectedId: id,
      positions: {
        ...state.positions,
        [id]: { nx: clampUnit(nx), ny: clampUnit(ny) }
      }
    }))
  }
}))
