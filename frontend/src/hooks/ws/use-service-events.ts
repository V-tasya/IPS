import { useQueryClient } from '@tanstack/react-query'

import { getListDevicesQueryKey } from '@/api/generated/devices/devices'
import type { DeviceResponse, TelemetryMessageResponse } from '@/api/generated/model'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { isNewer } from '@/lib/time'
import { SERVICE_TOPIC } from '@/lib/ws-topics'

const TOPICS = [SERVICE_TOPIC]

function withServiceMessage(
  device: DeviceResponse,
  { state, reported_at: reportedAt }: TelemetryMessageResponse
): DeviceResponse {
  if (!state || !isNewer(reportedAt, device.state?.reported_at)) {
    return device
  }

  return {
    ...device,
    state: { ...state, reported_at: reportedAt },
    last_seen_at: isNewer(reportedAt, device.last_seen_at ?? undefined)
      ? reportedAt
      : device.last_seen_at
  }
}

// Writes each device's status and battery, as they arrive, into the cache of the device lists.
export function useServiceEvents() {
  const queryClient = useQueryClient()
  useWsTopics(TOPICS)

  useWsMessage('service', ({ telemetry }) => {
    queryClient.setQueriesData<DeviceResponse[]>(
      { queryKey: getListDevicesQueryKey() },
      (devices) =>
        devices?.map((device) =>
          device.id === telemetry.device_id ? withServiceMessage(device, telemetry) : device
        )
    )
  })
}
