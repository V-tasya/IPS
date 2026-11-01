import { useEffect } from 'react'

import { getListDevicesQueryKey } from '@/api/generated/devices/devices'
import {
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
import {
  clearFloorPlanFile,
  loadFloorPlanFile,
  readStoredFloorPlan,
  saveFloorPlanFile,
  writeStoredFloorPlan
} from '@/lib/storage/floor-plan-storage'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'

// The longest map name the API takes, from the spec.
export const FLOOR_PLAN_NAME_MAX_LENGTH = updateMapBodyNameOneMax

// Runs one floor plan action. A failure is kept in the store instead of thrown, so callers stay
// fire-and-forget and the UI can read why the last action failed.
async function runAction(run: () => Promise<void>, { loading }: { loading: boolean }) {
  const store = useFloorPlanStore.getState()
  store.setError(null)
  if (loading) {
    store.setLoading(true)
  }
  try {
    await run()
  } catch (error) {
    store.setError(error instanceof Error ? error : new Error(String(error)))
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

async function showFile(file: Blob, name: string, metersPerPixel: number | null) {
  const url = URL.createObjectURL(file)
  try {
    const size = await readImageSize(url)
    useFloorPlanStore.getState().setImageSource({
      kind: 'image',
      url,
      name,
      naturalWidth: size.width,
      naturalHeight: size.height,
      mapId: null,
      metersPerPixel
    })
  } catch (error) {
    URL.revokeObjectURL(url)
    throw error
  }
}

// Shown in the browser only: the file is not uploaded and belongs to no map of the API.
async function openFloorPlanFile(file: File, name: string) {
  await showFile(file, name, null)
  writeStoredFloorPlan({ kind: 'file', name, metersPerPixel: null })
  await saveFloorPlanFile(file).catch(() => undefined)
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
    mapId: map.id,
    metersPerPixel: map.width_m === null ? null : map.width_m / size.width
  })
}

// The file is opened once it has a name: see FloorPlanNameDialog.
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

  await runAction(() => openFloorPlanFile(file, name), { loading: true })
}

// A map of the API is renamed there. A local file only has a name in the browser.
export async function renameFloorPlan(name: string) {
  const { source, renameSource } = useFloorPlanStore.getState()
  if (source.kind !== 'image') {
    return
  }

  if (source.mapId === null) {
    const stored = readStoredFloorPlan()
    if (stored?.kind === 'file') {
      writeStoredFloorPlan({ ...stored, name })
    }
    renameSource(name)
    return
  }

  const { mapId } = source
  await runAction(
    async () => {
      await updateMap(mapId, { name })
      renameSource(name)
      void queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
      void queryClient.invalidateQueries({ queryKey: getGetMapQueryKey(mapId) })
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
  void clearFloorPlanFile().catch(() => undefined)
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
  try {
    if (stored?.kind === 'map') {
      await openFloorPlanMap(await queryClient.fetchQuery(getGetMapQueryOptions(stored.mapId)))
    } else if (stored?.kind === 'file') {
      const file = await loadFloorPlanFile()
      if (file) {
        await showFile(file, stored.name, stored.metersPerPixel)
      }
    }
  } catch (error) {
    // A plan that cannot be opened again is forgotten, and the reason kept.
    writeStoredFloorPlan(null)
    throw error
  }
}

let restored = false

// Brings back the floor plan that was open before a reload, and keeps the scale marked on a
// local file. A map of the API needs none: its scale comes from the map.
export function useRestoreFloorPlan() {
  useEffect(() => {
    if (!restored) {
      restored = true
      void runAction(restoreFloorPlan, { loading: true })
    }

    return useMapCalibrationStore.subscribe((state, previous) => {
      const stored = readStoredFloorPlan()
      if (state.calibration !== previous.calibration && stored?.kind === 'file') {
        writeStoredFloorPlan({
          ...stored,
          metersPerPixel: state.calibration?.metersPerPixel ?? null
        })
      }
    })
  }, [])
}
