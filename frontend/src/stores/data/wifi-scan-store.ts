import { create } from 'zustand'

import type { WifiScanMessage } from '@/api/generated/model'

// The command carries no id, so the first scan a tag reports after it ends the wait, and a tag
// that never answers ends it here.
export const WIFI_SCAN_TIMEOUT_MS = 20_000

export type WifiScanResult = Pick<WifiScanMessage, 'networks'> & { receivedAt: string }

type WifiScanState = {
  // Timers of the scans waiting for an answer, by device id.
  scanning: Record<string, number>
  // Tags whose last requested scan timed out, until they report a scan or are asked again.
  unanswered: Record<string, true>
  // The newest scan each tag reported since the page loaded.
  results: Record<string, WifiScanResult>
  startScan: (deviceId: string) => void
  finishScan: (message: WifiScanMessage) => void
}

function without<T>(record: Record<string, T>, deviceId: string) {
  const { [deviceId]: _, ...rest } = record
  return rest
}

export const useWifiScanStore = create<WifiScanState>((set, get) => ({
  scanning: {},
  unanswered: {},
  results: {},
  startScan: (deviceId) => {
    window.clearTimeout(get().scanning[deviceId])
    const timer = window.setTimeout(() => {
      set((state) => ({
        scanning: without(state.scanning, deviceId),
        unanswered: { ...state.unanswered, [deviceId]: true }
      }))
    }, WIFI_SCAN_TIMEOUT_MS)
    set((state) => ({
      scanning: { ...state.scanning, [deviceId]: timer },
      unanswered: without(state.unanswered, deviceId)
    }))
  },
  finishScan: ({ device_id: deviceId, networks }) => {
    window.clearTimeout(get().scanning[deviceId])
    set((state) => ({
      scanning: without(state.scanning, deviceId),
      unanswered: without(state.unanswered, deviceId),
      results: {
        ...state.results,
        [deviceId]: { networks, receivedAt: new Date().toISOString() }
      }
    }))
  }
}))
