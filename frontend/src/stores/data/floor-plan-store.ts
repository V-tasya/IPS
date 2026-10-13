import { create } from 'zustand'

export type MapSource =
  | { kind: 'none' }
  | {
      kind: 'image'
      url: string
      name: string
      naturalWidth: number
      naturalHeight: number
      // Set for the image of a map from the API. A file picked from disk belongs to no map.
      mapId: string | null
      // Known for a map from the API, which stores its size in meters.
      metersPerPixel: number | null
    }

type FloorPlanStore = {
  source: MapSource
  loading: boolean
  // A file picked from disk that waits for its name.
  pendingFile: File | null
  setLoading: (loading: boolean) => void
  setPendingFile: (file: File | null) => void
  renameSource: (name: string) => void
  setImageSource: (source: Extract<MapSource, { kind: 'image' }>) => void
  clearSource: () => void
}

function revokeIfLocalFile(source: MapSource) {
  if (source.kind === 'image' && source.url.startsWith('blob:')) {
    URL.revokeObjectURL(source.url)
  }
}

export function getMapWorldSize(source: MapSource) {
  if (source.kind === 'image') {
    return { width: source.naturalWidth, height: source.naturalHeight }
  }

  return { width: 0, height: 0 }
}

export function getMapSourceKey(source: MapSource) {
  if (source.kind === 'image') {
    return source.url
  }

  return 'none'
}

export const useFloorPlanStore = create<FloorPlanStore>((set, get) => ({
  source: { kind: 'none' },
  loading: false,
  pendingFile: null,
  setLoading: (loading) => {
    set({ loading })
  },
  setPendingFile: (pendingFile) => {
    set({ pendingFile })
  },
  renameSource: (name) => {
    const { source } = get()
    if (source.kind === 'image') {
      set({ source: { ...source, name } })
    }
  },
  setImageSource: (source) => {
    revokeIfLocalFile(get().source)
    set({ source })
  },
  clearSource: () => {
    revokeIfLocalFile(get().source)
    set({ source: { kind: 'none' } })
  }
}))
