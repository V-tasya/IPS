import { create } from 'zustand'

export type MapSource =
  | { kind: 'none' }
  | {
      kind: 'image'
      url: string
      name: string
      naturalWidth: number
      naturalHeight: number
    }

type FloorPlanStore = {
  source: MapSource
  setImageSource: (source: Extract<MapSource, { kind: 'image' }>) => void
  clearSource: () => void
}

function revokeIfImage(source: MapSource) {
  if (source.kind === 'image') {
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
  setImageSource: (source) => {
    revokeIfImage(get().source)
    set({ source })
  },
  clearSource: () => {
    revokeIfImage(get().source)
    set({ source: { kind: 'none' } })
  }
}))
