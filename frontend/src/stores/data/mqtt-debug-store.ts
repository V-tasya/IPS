import { create } from 'zustand'

import type { MqttMessage } from '@/api/generated/model'

const MAX_MESSAGES = 500

export type MqttDebugEntry = MqttMessage & { id: number }

type MqttDebugState = {
  entries: MqttDebugEntry[]
  nextId: number
  paused: boolean
  add: (message: MqttMessage) => void
  clear: () => void
  setPaused: (paused: boolean) => void
}

// The MQTT messages the debug panel received while it was open, newest first. Not persisted.
export const useMqttDebugStore = create<MqttDebugState>()((set) => ({
  entries: [],
  nextId: 0,
  paused: false,
  add: (message) =>
    set((state) =>
      state.paused
        ? state
        : {
            entries: [{ ...message, id: state.nextId }, ...state.entries].slice(0, MAX_MESSAGES),
            nextId: state.nextId + 1
          }
    ),
  clear: () => set({ entries: [] }),
  setPaused: (paused) => set({ paused })
}))
