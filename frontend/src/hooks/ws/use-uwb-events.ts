import { useQueryClient } from '@tanstack/react-query'

import { getGetLatestTagPositionsQueryKey } from '@/api/generated/maps/maps'
import type { TagPositionResponse } from '@/api/generated/model'
import { useWsMessage } from '@/hooks/ws/use-ws-message'
import { useWsTopics } from '@/hooks/ws/use-ws-topics'
import { isNewer } from '@/lib/time'
import { uwbTopic } from '@/lib/ws-topics'

function withPosition(positions: TagPositionResponse[], position: TagPositionResponse) {
  const current = positions.find((item) => item.device_id === position.device_id)

  return isNewer(position.measured_at, current?.measured_at)
    ? [...positions.filter((item) => item.device_id !== position.device_id), position]
    : positions
}

// Writes the tag positions of the map, as they are computed, into the cache of its REST query.
export function useUwbEvents(mapId: string) {
  const queryClient = useQueryClient()
  useWsTopics(mapId === '' ? [] : [uwbTopic(mapId)])

  useWsMessage('uwb', ({ position }) => {
    if (position.map_id !== mapId) {
      return
    }

    queryClient.setQueryData<TagPositionResponse[]>(
      getGetLatestTagPositionsQueryKey(mapId),
      (positions) => positions && withPosition(positions, position)
    )
  })
}
