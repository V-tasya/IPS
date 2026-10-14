import { useEffect, useEffectEvent } from 'react'

import { useWsStore, type ServerMessageOf, type ServerMessageType } from '@/stores/data/ws-store'

export function useWsMessage<T extends ServerMessageType>(
  type: T,
  handler: (message: ServerMessageOf<T>) => void
) {
  const onMessage = useWsStore((state) => state.onMessage)
  const handle = useEffectEvent(handler)

  useEffect(() => {
    return onMessage(type, (message) => {
      handle(message)
    })
  }, [onMessage, type])
}
