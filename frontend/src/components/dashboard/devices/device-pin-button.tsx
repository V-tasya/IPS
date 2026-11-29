import { Pin, PinOff } from 'lucide-react'

import { errorMessage } from '@/api/error'
import { DeviceType, type DeviceResponse } from '@/api/generated/model'
import { Button } from '@/components/ui/button'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { toast } from '@/lib/toast'

function onError(error: unknown) {
  toast.error(errorMessage(error))
}

// Pins a device to the active map or unpins it. An anchor needs a position on the map first.
export function DevicePinButton({ device }: { device: DeviceResponse }) {
  const { map } = useActiveMap()
  const { pin, unpin } = useDeviceMutations()
  if (!map) {
    return null
  }

  const pinnedHere = device.pinned_map_id === map.id
  const placedHere = device.placements.some((placement) => placement.map_id === map.id)
  const canPin = device.type === DeviceType.tag || placedHere
  const pending = pin.isPending || unpin.isPending

  if (pinnedHere) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={pending}
        title={device.type === DeviceType.anchor ? 'Removes the anchor from this map' : undefined}
        onClick={() => unpin.mutate({ deviceId: device.id }, { onError })}
      >
        <PinOff aria-hidden />
        Unpin
      </Button>
    )
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={pending || !canPin}
      title={canPin ? undefined : 'Place the anchor on this map first'}
      onClick={() => pin.mutate({ deviceId: device.id, data: { map_id: map.id } }, { onError })}
    >
      <Pin aria-hidden />
      Pin to this map
    </Button>
  )
}
