import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const HEATMAP_STORAGE_KEY = 'ips-heatmap'

type HeatmapState = {
  networkId: string | null
  mergeSsid: boolean
  showAllNetworks: boolean
  channel: number
  setNetworkId: (networkId: string) => void
  setMergeSsid: (mergeSsid: boolean) => void
  setShowAllNetworks: (showAllNetworks: boolean) => void
  setChannel: (channel: number) => void
}

export const useHeatmapStore = create<HeatmapState>()(
  persist(
    (set) => ({
      networkId: null,
      mergeSsid: false,
      showAllNetworks: false,
      channel: 1,
      setNetworkId: (networkId) => {
        set({ networkId })
      },
      setMergeSsid: (mergeSsid) => {
        set({ mergeSsid })
      },
      setShowAllNetworks: (showAllNetworks) => {
        set({ showAllNetworks })
      },
      setChannel: (channel) => {
        set({ channel })
      }
    }),
    { name: HEATMAP_STORAGE_KEY }
  )
)
