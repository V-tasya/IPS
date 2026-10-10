import { useEffect } from 'react'

import { useWsStore } from '@/stores/data/ws-store'

export function useWsTopics(topics: readonly string[]) {
  const retainTopics = useWsStore((state) => state.retainTopics)
  const key = topics.toSorted().join('\0')

  useEffect(() => {
    const unique = key.length === 0 ? [] : key.split('\0')
    return retainTopics(unique)
  }, [key, retainTopics])
}
