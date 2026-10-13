import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const DEBUG_STORAGE_KEY = 'ips-debug'

type DebugState = {
  showDebugInfo: boolean
  setShowDebugInfo: (showDebugInfo: boolean) => void
}

export const useDebugStore = create<DebugState>()(
  persist(
    (set) => ({
      showDebugInfo: false,
      setShowDebugInfo: (showDebugInfo) => {
        set({ showDebugInfo })
      }
    }),
    { name: DEBUG_STORAGE_KEY }
  )
)
