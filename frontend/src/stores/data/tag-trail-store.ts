import { create } from 'zustand'

import type { UnitPoint } from '@/lib/map/device-position'

// How far back a tag's trail on the map reaches.
export const TAG_TRAIL_MS = 10_000

type TrailPoint = UnitPoint & { at: number }

type TagTrailState = {
  // The last positions of each tag on the active map, oldest first. `at` is when the browser got
  // the position, so a tag whose clock is off still has a trail.
  trails: Record<string, TrailPoint[]>
  mapId: string | null
  // A point on another map than the trails starts them again.
  record: (mapId: string, id: string, point: UnitPoint, at: number) => void
  prune: (now: number) => void
  clear: () => void
}

export const useTagTrailStore = create<TagTrailState>((set) => ({
  trails: {},
  mapId: null,
  record: (mapId, id, point, at) => {
    set((state) => {
      const trails = state.mapId === mapId ? state.trails : {}
      const trail = trails[id] ?? []
      const last = trail.at(-1)
      if (last && last.nx === point.nx && last.ny === point.ny) {
        return state
      }
      return { mapId, trails: { ...trails, [id]: [...trail, { nx: point.nx, ny: point.ny, at }] } }
    })
  },
  prune: (now) => {
    set((state) => {
      const trails: Record<string, TrailPoint[]> = {}
      let changed = false
      for (const [id, trail] of Object.entries(state.trails)) {
        const kept = trail.filter((point) => now - point.at <= TAG_TRAIL_MS)
        changed ||= kept.length !== trail.length
        if (kept.length > 0) {
          trails[id] = kept
        }
      }
      return changed ? { trails } : state
    })
  },
  clear: () => set({ trails: {}, mapId: null })
}))
