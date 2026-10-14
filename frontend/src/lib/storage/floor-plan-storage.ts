// Which floor plan was open, so a reload brings it back. A map of the API is remembered by its
// id. A file picked from disk exists only in the browser, so its bytes are kept in IndexedDB,
// which has room for them unlike localStorage.
import { STORAGE_KEYS, WORKSPACE_DATABASE } from '@/lib/storage/keys'

export type StoredFloorPlan =
  | { kind: 'map'; mapId: string }
  | { kind: 'file'; name: string; metersPerPixel: number | null }

const STORAGE_KEY = STORAGE_KEYS.workspaceFloorPlan
const FILE_STORE = WORKSPACE_DATABASE.floorPlanFiles
const FILE_KEY = WORKSPACE_DATABASE.currentFloorPlanFile

export function readStoredFloorPlan(): StoredFloorPlan | null {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!stored || typeof stored !== 'object') {
      return null
    }

    const plan = stored as Record<string, unknown>
    if (plan.kind === 'map' && typeof plan.mapId === 'string') {
      return { kind: 'map', mapId: plan.mapId }
    }

    if (plan.kind === 'file' && typeof plan.name === 'string') {
      return {
        kind: 'file',
        name: plan.name,
        metersPerPixel: typeof plan.metersPerPixel === 'number' ? plan.metersPerPixel : null
      }
    }

    return null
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

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(WORKSPACE_DATABASE.name)
    request.addEventListener('upgradeneeded', () => {
      request.result.createObjectStore(FILE_STORE)
    })
    request.addEventListener('success', () => resolve(request.result))
    request.addEventListener('error', () => reject(request.error))
  })
}

async function withFileStore<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>
) {
  const database = await openDatabase()
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = run(database.transaction(FILE_STORE, mode).objectStore(FILE_STORE))
      request.addEventListener('success', () => resolve(request.result))
      request.addEventListener('error', () => reject(request.error))
    })
  } finally {
    database.close()
  }
}

export async function saveFloorPlanFile(file: Blob) {
  await withFileStore('readwrite', (store) => store.put(file, FILE_KEY))
}

export async function loadFloorPlanFile() {
  const file = await withFileStore<unknown>('readonly', (store) => store.get(FILE_KEY))
  return file instanceof Blob ? file : null
}

export async function clearFloorPlanFile() {
  await withFileStore('readwrite', (store) => store.delete(FILE_KEY))
}
