import { useEffect } from 'react'

import { errorMessage } from '@/api/error'
import { getListDevicesQueryKey } from '@/api/generated/devices/devices'
import {
  createMap,
  deleteMap,
  getGetLatestTagPositionsQueryKey,
  getGetMapQueryKey,
  getGetMapQueryOptions,
  getGetWifiScansQueryKey,
  getListMapsQueryKey,
  updateMap
} from '@/api/generated/maps/maps'
import { updateMapBodyNameOneMax } from '@/api/generated/maps/maps.zod'
import type { MapResponse } from '@/api/generated/model'
import { queryClient } from '@/api/query-client'
import { mapImageUrl } from '@/hooks/api/use-maps'
import { readStoredFloorPlan, writeStoredFloorPlan } from '@/lib/storage/floor-plan-storage'
import { toast } from '@/lib/toast'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'

// The longest map name the API takes, from the spec.
export const FLOOR_PLAN_NAME_MAX_LENGTH = updateMapBodyNameOneMax

const UPLOAD_TIMEOUT_MS = 120_000

// Runs one floor plan action. A failure is kept in the store and shown instead of thrown, so
// callers stay fire-and-forget.
async function runAction(
  run: () => Promise<void>,
  { loading, silent = false }: { loading: boolean; silent?: boolean }
) {
  const store = useFloorPlanStore.getState()
  store.setError(null)
  if (loading) {
    store.setLoading(true)
  }
  try {
    await run()
  } catch (error) {
    store.setError(error instanceof Error ? error : new Error(String(error)))
    if (!silent) {
      toast.error(errorMessage(error))
    }
  } finally {
    if (loading) {
      store.setLoading(false)
    }
  }
}

function readImageSize(url: string) {
  return new Promise<{ width: number; height: number }>((resolve, reject) => {
    const image = new Image()
    image.addEventListener('load', () => {
      if (image.naturalWidth > 0 && image.naturalHeight > 0) {
        resolve({ width: image.naturalWidth, height: image.naturalHeight })
      } else {
        reject(new Error('Image has no size'))
      }
    })
    image.addEventListener('error', () => {
      reject(new Error('Could not read image'))
    })
    image.src = url
  })
}

function storeMap(map: MapResponse) {
  queryClient.setQueryData<MapResponse[]>(getListMapsQueryKey(), (maps) =>
    maps?.map((item) => (item.id === map.id ? map : item))
  )
  queryClient.setQueryData(getGetMapQueryKey(map.id), map)
}

async function openFloorPlanMap(map: MapResponse) {
  useSelectionStore.getState().selectMap(map.id)
  writeStoredFloorPlan({ kind: 'map', mapId: map.id })

  const url = mapImageUrl(map.id)
  const size = await readImageSize(url)
  useFloorPlanStore.getState().setImageSource({
    kind: 'image',
    url,
    name: map.name,
    naturalWidth: size.width,
    naturalHeight: size.height,
    imageWidthPx: map.image_width_px,
    mapId: map.id,
    metersPerPixel: map.width_m === null ? null : map.width_m / size.width
  })
}

// The file is uploaded once it has a name: see FloorPlanNameDialog.
export function pickFloorPlanFile(file: File) {
  useFloorPlanStore.getState().setPendingFile(file)
}

export function cancelFloorPlanFile() {
  useFloorPlanStore.getState().setPendingFile(null)
}

export async function confirmFloorPlanFile(name: string) {
  const file = useFloorPlanStore.getState().pendingFile
  cancelFloorPlanFile()
  if (!file) {
    return
  }

  await runAction(
    async () => {
      const map = await createMap({ name, file }, { timeout: UPLOAD_TIMEOUT_MS })
      await queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
      await openFloorPlanMap(map)
    },
    { loading: true }
  )
}

export async function renameFloorPlan(name: string) {
  const { source, renameSource } = useFloorPlanStore.getState()
  if (source.kind !== 'image') {
    return
  }

  const { mapId } = source
  await runAction(
    async () => {
      storeMap(await updateMap(mapId, { name }))
      renameSource(name)
    },
    { loading: false }
  )
}

// The scale in the store is per pixel of the image as the browser sized it, which for an SVG can
// differ from the size the API read. A failed save puts the last saved scale back.
export async function saveFloorPlanScale(metersPerPixel: number) {
  const { source, setMetersPerPixel } = useFloorPlanStore.getState()
  if (source.kind !== 'image') {
    return
  }

  const { mapId, naturalWidth, imageWidthPx, metersPerPixel: saved } = source
  const metersPerApiPixel = (metersPerPixel * naturalWidth) / imageWidthPx
  await runAction(
    async () => {
      try {
        storeMap(await updateMap(mapId, { meters_per_pixel: metersPerApiPixel }))
        setMetersPerPixel(metersPerPixel)
      } catch (error) {
        const calibration = useMapCalibrationStore.getState()
        if (saved === null) {
          calibration.reset()
        } else {
          calibration.setScale(saved)
        }
        throw error
      }
    },
    { loading: false }
  )
}

export async function pickFloorPlanMap(map: MapResponse) {
  await runAction(() => openFloorPlanMap(map), { loading: true })
}

export function closeFloorPlan() {
  useFloorPlanStore.getState().clearSource()
  useFloorPlanStore.getState().setError(null)
  useSelectionStore.getState().selectMap(null)
  writeStoredFloorPlan(null)
}

// Deletes a map of the API and closes it. The API deletes with it the anchors placed on it and the
// tag positions measured on it. Throws, so the dialog that asked can tell why it failed.
export async function deleteFloorPlan(mapId: string) {
  await deleteMap(mapId)
  // Moves the active map off this one first, or its open queries would ask for a deleted map.
  queryClient.setQueryData<MapResponse[]>(getListMapsQueryKey(), (maps) =>
    maps?.filter((map) => map.id !== mapId)
  )
  closeFloorPlan()
  queryClient.removeQueries({ queryKey: getGetMapQueryKey(mapId) })
  queryClient.removeQueries({ queryKey: getGetLatestTagPositionsQueryKey(mapId) })
  queryClient.removeQueries({ queryKey: getGetWifiScansQueryKey(mapId) })
  void queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
  void queryClient.invalidateQueries({ queryKey: getListDevicesQueryKey() })
}

async function restoreFloorPlan() {
  const stored = readStoredFloorPlan()
  if (!stored) {
    return
  }

  try {
    await openFloorPlanMap(await queryClient.fetchQuery(getGetMapQueryOptions(stored.mapId)))
  } catch (error) {
    // A plan that cannot be opened again is forgotten, and the reason kept.
    writeStoredFloorPlan(null)
    throw error
  }
}

let restored = false

// Brings back the floor plan that was open before a reload. Nobody asked for it, so a map that is
// gone is forgotten without a message.
export function useRestoreFloorPlan() {
  useEffect(() => {
    if (!restored) {
      restored = true
      void runAction(restoreFloorPlan, { loading: true, silent: true })
    }
  }, [])
}
