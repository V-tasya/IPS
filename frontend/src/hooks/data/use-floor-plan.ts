import { useEffect } from 'react'

import {
  getGetMapQueryKey,
  getGetMapQueryOptions,
  getListMapsQueryKey,
  updateMap
} from '@/api/generated/maps/maps'
import type { MapResponse } from '@/api/generated/model'
import { mapImageUrl } from '@/hooks/data/use-maps'
import { toast } from '@/hooks/ui/use-toast'
import {
  clearFloorPlanFile,
  loadFloorPlanFile,
  readStoredFloorPlan,
  saveFloorPlanFile,
  writeStoredFloorPlan
} from '@/lib/floor-plan-storage'
import { queryClient } from '@/lib/query-client'
import { useFloorPlanStore } from '@/stores/data/floor-plan-store'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'

// The longest map name the API takes.
export const FLOOR_PLAN_NAME_MAX_LENGTH = 100
export const FLOOR_PLAN_FILE_ACCEPT = '.png,.jpg,.jpeg,.svg,image/png,image/jpeg,image/svg+xml'

async function whileLoading<T>(run: () => Promise<T>) {
  useFloorPlanStore.getState().setLoading(true)
  try {
    return await run()
  } finally {
    useFloorPlanStore.getState().setLoading(false)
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
  if (!map.has_image) {
    useFloorPlanStore.getState().clearSource()
    return
  }

  const url = mapImageUrl(map.id)
  const size = await readImageSize(url)
  useFloorPlanStore.getState().setImageSource({
    kind: 'image',
    url,
    name: map.name,
    naturalWidth: size.width,
    naturalHeight: size.height,
    mapId: map.id,
    metersPerPixel: map.width_m / size.width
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

  try {
    await whileLoading(() => openFloorPlanFile(file, name))
  } catch {
    toast.error('Could not load that map file')
  }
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

  try {
    await updateMap(source.mapId, { name })
    renameSource(name)
    void queryClient.invalidateQueries({ queryKey: getListMapsQueryKey() })
    void queryClient.invalidateQueries({ queryKey: getGetMapQueryKey(source.mapId) })
  } catch {
    toast.error('Could not rename the map')
  }
}

export async function pickFloorPlanMap(map: MapResponse) {
  try {
    await whileLoading(() => openFloorPlanMap(map))
  } catch {
    toast.error(`Could not load the floor plan of ${map.name}`)
  }
}

export function closeFloorPlan() {
  useFloorPlanStore.getState().clearSource()
  useSelectionStore.getState().selectMap(null)
  writeStoredFloorPlan(null)
  void clearFloorPlanFile().catch(() => undefined)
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
  } catch {
    writeStoredFloorPlan(null)
  }
}

let restored = false

// Brings back the floor plan that was open before a reload, and keeps the scale marked on a
// local file. A map of the API needs none: its scale comes from the map.
export function useRestoreFloorPlan() {
  useEffect(() => {
    if (!restored) {
      restored = true
      void whileLoading(restoreFloorPlan)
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
