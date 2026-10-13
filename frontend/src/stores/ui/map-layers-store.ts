import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const MAP_LAYERS_STORAGE_KEY = 'ips-map-layers'

export const MAP_LAYERS = [
  { id: 'floorPlan', label: 'Floor plan' },
  { id: 'heatmap', label: 'RSSI heatmap' },
  { id: 'channelHeatmap', label: 'Channel heatmap' },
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
  channelHeatmap: false,
  anchors: true,
  tags: true
}

// The map shows one heatmap at a time, so turning one on turns the other off.
const EXCLUSIVE_WITH: Partial<Record<MapLayerId, MapLayerId>> = {
  heatmap: 'channelHeatmap',
  channelHeatmap: 'heatmap'
}

function withLayer(visible: LayerVisibility, id: MapLayerId, shown: boolean): LayerVisibility {
  const other = EXCLUSIVE_WITH[id]
  return {
    ...visible,
    [id]: shown,
    ...(shown && other ? { [other]: false } : {})
  }
}

// Stored visibility may come from a version with other layers, so only known ones are taken.
function readVisibility(persisted: unknown): LayerVisibility {
  const stored =
    persisted && typeof persisted === 'object'
      ? (persisted as { visible?: Record<string, unknown> }).visible
      : undefined
  const visible = { ...DEFAULT_VISIBILITY }
  for (const layer of MAP_LAYERS) {
    const shown = stored?.[layer.id]
    if (typeof shown === 'boolean') {
      visible[layer.id] = shown
    }
  }
  return visible
}

export const useMapLayersStore = create<MapLayersStore>()(
  persist(
    (set) => ({
      visible: DEFAULT_VISIBILITY,
      setLayerVisible: (id, visible) => {
        set((state) => ({ visible: withLayer(state.visible, id, visible) }))
      },
      toggleLayer: (id) => {
        set((state) => ({ visible: withLayer(state.visible, id, !state.visible[id]) }))
      }
    }),
    {
      name: MAP_LAYERS_STORAGE_KEY,
      partialize: (state) => ({ visible: state.visible }),
      merge: (persisted, current) => ({ ...current, visible: readVisibility(persisted) })
    }
  )
)
