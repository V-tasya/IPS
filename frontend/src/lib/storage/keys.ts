import { clamp } from '@/lib/math'

// Everything the app keeps in the browser, by what it is: settings are what the Settings dialog
// edits, view is what the sidebars and the map remember, workspace is what is open. Of server
// data only ids are stored.
export const STORAGE_KEYS = {
  // index.html reads the theme from this key before the app loads.
  settings: 'ips.settings',
  viewLayers: 'ips.view.layers',
  viewHeatmap: 'ips.view.heatmap',
  viewSidebar: 'ips.view.sidebar',
  workspaceFloorPlan: 'ips.workspace.floor-plan'
} as const

// IndexedDB holds what does not fit into localStorage.
export const WORKSPACE_DATABASE = {
  name: 'ips.workspace',
  floorPlanFiles: 'floor-plan-files',
  currentFloorPlanFile: 'current'
} as const

export function readRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

export function readBoolean(value: unknown, fallback: boolean) {
  return typeof value === 'boolean' ? value : fallback
}

export function readNumberInRange(value: unknown, min: number, max: number, fallback: number) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return fallback
  }

  return clamp(value, min, max)
}
