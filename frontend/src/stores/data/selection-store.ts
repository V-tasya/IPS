import { create } from 'zustand'

type SelectionState = {
  selectedMapId: string | null
  selectedDeviceId: string | null
  selectMap: (id: string | null) => void
  selectDevice: (id: string | null) => void
}

export const useSelectionStore = create<SelectionState>((set) => ({
  selectedMapId: null,
  selectedDeviceId: null,
  selectMap: (id) => {
    set({ selectedMapId: id })
  },
  selectDevice: (id) => {
    set({ selectedDeviceId: id })
  }
}))
