import { useQueryClient } from '@tanstack/react-query'

import {
  getGetMapQueryKey,
  getGetWifiScansQueryKey,
  getListMapsQueryKey,
  useCreateMap,
  useDeleteWifiScans,
  useDeleteMap,
  useGetMap,
  useListMaps,
  useUpdateMap
} from '@/api/generated/maps/maps'
import { getListWifiNetworksQueryKey } from '@/api/generated/wifi-networks/wifi-networks'
import { apiUrl } from '@/env'
import { useSelectionStore } from '@/stores/data/selection-store'

export function mapImageUrl(mapId: string) {
  return apiUrl(`/api/maps/${mapId}/image`)
}

export function useMapList() {
  return useListMaps()
}

export function useMapMutations() {
  const queryClient = useQueryClient()

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
  }
  const refreshOne = (mapId: string) => {
    refresh()
    void queryClient.invalidateQueries({ queryKey: getGetMapQueryKey(mapId) })
  }

  const createMap = useCreateMap({ mutation: { onSuccess: refresh } })
  const updateMap = useUpdateMap({
    mutation: { onSuccess: (_map, variables) => refreshOne(variables.mapId) }
  })
  const deleteMap = useDeleteMap({
    mutation: { onSuccess: (_map, variables) => refreshOne(variables.mapId) }
  })

  return { createMap, updateMap, deleteMap }
}

export function useMap(mapId: string | null) {
  return useGetMap(mapId ?? '', {
    query: { enabled: mapId !== null && mapId !== '' }
  })
}

// The first map stands in until one is chosen.
export function useActiveMap() {
  const selectedMapId = useSelectionStore((state) => state.selectedMapId)
  const maps = useMapList()
  const map = maps.data?.find((item) => item.id === selectedMapId) ?? maps.data?.[0] ?? null

  return { map, maps }
}

export function useSelectedMap() {
  const mapId = useSelectionStore((state) => state.selectedMapId)
  const map = useMap(mapId)

  return { mapId, map }
}

// Deletes the Wi-Fi readings of scans of a map, so they leave its heatmaps and the networks.
export function useDeleteMapWifiScans() {
  const queryClient = useQueryClient()

  return useDeleteWifiScans({
    mutation: {
      onSuccess: (_result, { mapId }) => {
        void queryClient.invalidateQueries({ queryKey: getGetWifiScansQueryKey(mapId) })
        void queryClient.invalidateQueries({ queryKey: getListWifiNetworksQueryKey() })
      }
    }
  })
}
