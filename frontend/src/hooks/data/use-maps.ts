import { useQueryClient } from '@tanstack/react-query'

import { apiUrl } from '@/api/client'
import {
  getGetMapQueryKey,
  getListMapsQueryKey,
  useCreateMap,
  useDeleteMap,
  useDeleteMapImage,
  useGetMap,
  useListMaps,
  useSetMapImage,
  useUpdateMap
} from '@/api/generated/maps/maps'
import { useSelectionStore } from '@/stores/data/selection-store'

export function mapImageUrl(mapId: string) {
  return `${apiUrl.replace(/\/$/, '')}/api/maps/${mapId}/image`
}

export function useMaps() {
  const queryClient = useQueryClient()
  const maps = useListMaps()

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

  return { maps, createMap, updateMap, deleteMap }
}

export function useMap(mapId: string | null) {
  return useGetMap(mapId ?? '', {
    query: { enabled: mapId !== null && mapId !== '' }
  })
}

export function useMapImage(mapId: string | null) {
  const queryClient = useQueryClient()

  const refresh = (id: string) => {
    void queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
    void queryClient.invalidateQueries({ queryKey: getGetMapQueryKey(id) })
  }

  const setImage = useSetMapImage({
    mutation: { onSuccess: (_map, variables) => refresh(variables.mapId) }
  })
  const deleteImage = useDeleteMapImage({
    mutation: { onSuccess: (_map, variables) => refresh(variables.mapId) }
  })

  return { url: mapId ? mapImageUrl(mapId) : null, setImage, deleteImage }
}

// There is no map picker yet, so the first map stands in until one is selected.
export function useActiveMap() {
  const selectedMapId = useSelectionStore((state) => state.selectedMapId)
  const maps = useListMaps()
  const map = maps.data?.find((item) => item.id === selectedMapId) ?? maps.data?.[0] ?? null

  return { map, maps }
}

export function useSelectedMap() {
  const mapId = useSelectionStore((state) => state.selectedMapId)
  const map = useMap(mapId)

  return { mapId, map }
}
