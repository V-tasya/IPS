import { MAP_LAYERS, useMapLayersStore } from '@/stores/ui/map-layers-store'

export function useMapLayers() {
  const visible = useMapLayersStore((state) => state.visible)
  const setLayerVisible = useMapLayersStore((state) => state.setLayerVisible)
  const toggleLayer = useMapLayersStore((state) => state.toggleLayer)

  return { layers: MAP_LAYERS, visible, setLayerVisible, toggleLayer }
}
