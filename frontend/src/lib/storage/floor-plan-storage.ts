// Which map was open, so a reload brings it back.
import { STORAGE_KEYS } from '@/lib/storage/keys'

type StoredFloorPlan = { kind: 'map'; mapId: string }

const STORAGE_KEY = STORAGE_KEYS.workspaceFloorPlan

export function readStoredFloorPlan(): StoredFloorPlan | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!stored || typeof stored !== 'object') {
      return null
    }

    const plan = stored as Record<string, unknown>
    return plan.kind === 'map' && typeof plan.mapId === 'string'
      ? { kind: 'map', mapId: plan.mapId }
      : null
  } catch {
    return null
  }
}

export function writeStoredFloorPlan(plan: StoredFloorPlan | null) {
  try {
    if (plan) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(plan))
    } else {
      localStorage.removeItem(STORAGE_KEY)
    }
  } catch {
    // Storage can be full or blocked. The plan is then simply not restored.
  }
}
