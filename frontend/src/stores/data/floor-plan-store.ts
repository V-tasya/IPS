import { create } from 'zustand'

export type MapSource =
  | { kind: 'none' }
  | {
      kind: 'image'
      url: string
      name: string
      naturalWidth: number
      naturalHeight: number
      // The width the API read from the image. Its scale is per pixel of this width.
      imageWidthPx: number
      mapId: string
      // Known once the map has a scale.
      metersPerPixel: number | null
    }

type FloorPlanStore = {
  source: MapSource
  loading: boolean
  // Why the last floor plan action failed: an ApiError from the API, an Error from reading the image.
  error: Error | null
  // A file picked from disk that waits for its name.
  pendingFile: File | null
  setLoading: (loading: boolean) => void
  setError: (error: Error | null) => void
  setPendingFile: (file: File | null) => void
  renameSource: (name: string) => void
  setMetersPerPixel: (metersPerPixel: number) => void
  setImageSource: (source: Extract<MapSource, { kind: 'image' }>) => void
  clearSource: () => void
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
  error: null,
  pendingFile: null,
  setLoading: (loading) => {
    set({ loading })
  },
  setError: (error) => {
    set({ error })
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
  setMetersPerPixel: (metersPerPixel) => {
    const { source } = get()
    if (source.kind === 'image') {
      set({ source: { ...source, metersPerPixel } })
    }
  },
  setImageSource: (source) => {
    set({ source })
  },
  clearSource: () => {
    set({ source: { kind: 'none' } })
  }
}))
