import { useEffect } from 'react'

import { DeviceType } from '@/api/generated/model'
import { useActiveMap } from '@/hooks/api/use-maps'
import type { MapDevice } from '@/hooks/map/use-map-devices'
import { useTagTrailStore } from '@/stores/data/tag-trail-store'

const PRUNE_INTERVAL_MS = 250

// Keeps the trails of the tags on the active map while `enabled`, and drops them otherwise.
export function useTagTrails(devices: MapDevice[], enabled: boolean) {
  const { map } = useActiveMap()
  const mapId = map?.id ?? ''

  useEffect(() => () => useTagTrailStore.getState().clear(), [])

  useEffect(() => {
    const { record, clear } = useTagTrailStore.getState()
    if (!enabled || mapId === '') {
      clear()
      return
    }
    const now = Date.now()
    for (const marker of devices) {
      if (marker.device.type === DeviceType.tag) {
        record(mapId, marker.device.id, marker, now)
      }
    }
  }, [devices, enabled, mapId])

  useEffect(() => {
    if (!enabled) {
      return
    }
    const timer = window.setInterval(
      () => useTagTrailStore.getState().prune(Date.now()),
      PRUNE_INTERVAL_MS
    )
    return () => window.clearInterval(timer)
  }, [enabled])
}
