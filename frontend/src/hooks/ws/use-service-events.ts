import { useQueryClient } from '@tanstack/react-query'

import type { TelemetryMessageResponse } from '@/api/generated/model'
import { getListTelemetryQueryKey } from '@/api/generated/telemetry/telemetry'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { latestServiceParams } from '@/lib/devices'
import { isNewer } from '@/lib/time'
import { SERVICE_TOPIC } from '@/lib/ws-topics'

const TOPICS = [SERVICE_TOPIC]

// Writes each device's service messages, as they arrive, into the cache of its REST query.
export function useServiceEvents() {
  const queryClient = useQueryClient()
  useWsTopics(TOPICS)

  useWsMessage('service', ({ telemetry }) => {
    queryClient.setQueryData<TelemetryMessageResponse[]>(
      getListTelemetryQueryKey(latestServiceParams(telemetry.device_id)),
      (current) =>
        isNewer(telemetry.reported_at, current?.[0]?.reported_at) ? [telemetry] : current
    )
  })
}
