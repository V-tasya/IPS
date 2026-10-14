import { create } from 'zustand'
import { persist } from 'zustand/middleware'

import { readBoolean, readRecord, STORAGE_KEYS } from '@/lib/storage/keys'
import { WIFI_CHANNELS } from '@/lib/wifi/channels'

type HeatmapView = {
  networkId: string | null
  mergeSsid: boolean
  showAllNetworks: boolean
  channel: number
  showCursorValue: boolean
  showScanPoints: boolean
}

type HeatmapState = HeatmapView & {
  setNetworkId: (networkId: string) => void
  setMergeSsid: (mergeSsid: boolean) => void
  setShowAllNetworks: (showAllNetworks: boolean) => void
  setChannel: (channel: number) => void
  setShowCursorValue: (showCursorValue: boolean) => void
  setShowScanPoints: (showScanPoints: boolean) => void
}

const DEFAULTS: HeatmapView = {
  networkId: null,
  mergeSsid: false,
  showAllNetworks: false,
  channel: 1,
  showCursorValue: false,
  showScanPoints: false
}

function readView(value: unknown): HeatmapView {
  const raw = readRecord(value)

  return {
    networkId: typeof raw.networkId === 'string' ? raw.networkId : DEFAULTS.networkId,
    mergeSsid: readBoolean(raw.mergeSsid, DEFAULTS.mergeSsid),
    showAllNetworks: readBoolean(raw.showAllNetworks, DEFAULTS.showAllNetworks),
    channel: WIFI_CHANNELS.find((channel) => channel === raw.channel) ?? DEFAULTS.channel,
    showCursorValue: readBoolean(raw.showCursorValue, DEFAULTS.showCursorValue),
    showScanPoints: readBoolean(raw.showScanPoints, DEFAULTS.showScanPoints)
  }
}

export const useHeatmapStore = create<HeatmapState>()(
  persist(
    (set) => ({
      ...DEFAULTS,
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
      },
      setShowCursorValue: (showCursorValue) => {
        set({ showCursorValue })
      },
      setShowScanPoints: (showScanPoints) => {
        set({ showScanPoints })
      }
    }),
    {
      name: STORAGE_KEYS.viewHeatmap,
      partialize: (state): HeatmapView => ({
        networkId: state.networkId,
        mergeSsid: state.mergeSsid,
        showAllNetworks: state.showAllNetworks,
        channel: state.channel,
        showCursorValue: state.showCursorValue,
        showScanPoints: state.showScanPoints
      }),
      merge: (persisted, current) => ({ ...current, ...readView(persisted) })
    }
  )
)
