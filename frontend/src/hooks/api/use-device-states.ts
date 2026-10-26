import { useQueries } from '@tanstack/react-query'

import type { DeviceStateResponse, TelemetryMessageResponse } from '@/api/generated/model'
import { getListTelemetryQueryOptions } from '@/api/generated/telemetry/telemetry'
import { useFallbackRefetchInterval } from '@/hooks/ws/use-fallback-refetch-interval'
import { useServiceEvents } from '@/hooks/ws/use-service-events'
import { latestServiceParams } from '@/lib/devices'

export type DeviceLatestState = {
  state: DeviceStateResponse | null
  lastSeen: string | null
}

// The newest service message: status, battery and when the device last reported them.
function latestState(messages: TelemetryMessageResponse[]): DeviceLatestState {
  const message = messages[0]
  return { state: message?.state ?? null, lastSeen: message?.reported_at ?? null }
}

const NO_STATE: DeviceLatestState = { state: null, lastSeen: null }

export function useDeviceStates(deviceIds: readonly string[]) {
  const refetchInterval = useFallbackRefetchInterval()
  useServiceEvents()

  return useQueries({
    queries: deviceIds.map((deviceId) =>
      getListTelemetryQueryOptions(latestServiceParams(deviceId), {
        query: { select: latestState, refetchInterval }
      })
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
