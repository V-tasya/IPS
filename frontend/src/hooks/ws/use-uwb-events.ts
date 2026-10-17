import { useQueryClient } from '@tanstack/react-query'

import type { TagPositionResponse } from '@/api/generated/model'
import { getListTagPositionsQueryKey } from '@/api/generated/positioning/positioning'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { latestTagPositionParams } from '@/lib/map/device-position'
import { isNewer } from '@/lib/time'
import { uwbTopic } from '@/lib/ws-topics'

// Writes the tag positions of the map, as they are computed, into the cache of its REST queries.
export function useUwbEvents(mapId: string) {
  const queryClient = useQueryClient()
  useWsTopics(mapId === '' ? [] : [uwbTopic(mapId)])

  useWsMessage('uwb', ({ position }) => {
    if (position.map_id !== mapId) {
      return
    }

    queryClient.setQueryData<TagPositionResponse[]>(
      getListTagPositionsQueryKey(latestTagPositionParams(mapId, position.device_id)),
      (current) => (isNewer(position.measured_at, current?.[0]?.measured_at) ? [position] : current)
    )
  })
}
