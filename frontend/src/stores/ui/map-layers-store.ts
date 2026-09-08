import { create } from 'zustand'

export const MAP_LAYERS = [
  { id: 'floorPlan', label: 'Floor plan' },
  { id: 'heatmap', label: 'RSSI heatmap' },
  { id: 'anchors', label: 'Anchors' },
  { id: 'tags', label: 'Tags' }
] as const

export type MapLayerId = (typeof MAP_LAYERS)[number]['id']

type LayerVisibility = Record<MapLayerId, boolean>

type MapLayersStore = {
  visible: LayerVisibility
  setLayerVisible: (id: MapLayerId, visible: boolean) => void
  toggleLayer: (id: MapLayerId) => void
}

// Initial map overlay visibility — heatmap off until data is available.
const DEFAULT_VISIBILITY: LayerVisibility = {
  floorPlan: true,
  heatmap: false,
  anchors: true,
  tags: true
}

export const useMapLayersStore = create<MapLayersStore>((set) => ({
  visible: DEFAULT_VISIBILITY,
  setLayerVisible: (id, visible) => {
    set((state) => ({
      visible: { ...state.visible, [id]: visible }
    }))
  },
  toggleLayer: (id) => {
    set((state) => ({
      visible: { ...state.visible, [id]: !state.visible[id] }
    }))
  }
}))
