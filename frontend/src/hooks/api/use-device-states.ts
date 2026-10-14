import { useQueries } from '@tanstack/react-query'

import type { DeviceStateResponse, TelemetryMessageResponse } from '@/api/generated/model'
import { getListTelemetryQueryOptions } from '@/api/generated/telemetry/telemetry'

export type DeviceLatestState = {
  state: DeviceStateResponse | null
  lastSeen: string | null
}

// Only some messages carry the device state, so the newest one may not have it.
const STATE_LOOKBACK = 20
const STATE_REFETCH_MS = 15_000

function latestState(messages: TelemetryMessageResponse[]): DeviceLatestState {
  return {
    state: messages.find((message) => message.state !== null)?.state ?? null,
    lastSeen: messages[0]?.reported_at ?? null
  }
}

const NO_STATE: DeviceLatestState = { state: null, lastSeen: null }

export function useDeviceStates(deviceIds: readonly string[]) {
  return useQueries({
    queries: deviceIds.map((deviceId) =>
      getListTelemetryQueryOptions(
        { device_id: deviceId, limit: STATE_LOOKBACK },
        { query: { select: latestState, refetchInterval: STATE_REFETCH_MS } }
      )
    ),
    combine: (results): Record<string, DeviceLatestState | undefined> =>
      Object.fromEntries(
        results.map((result, index) => [
          deviceIds[index],
          result.isPending ? undefined : (result.data ?? NO_STATE)
        ])
      )
  })
}
