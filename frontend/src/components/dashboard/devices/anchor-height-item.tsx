import {
  setDevicePlacementBodyZMOneMax,
  setDevicePlacementBodyZMOneMin
} from '@/api/generated/devices/devices.zod'
import type { AnchorPlacementResponse } from '@/api/generated/model'
import { HeightItem } from '@/components/dashboard/devices/height-item'
import { useDeviceMutations } from '@/hooks/api/use-devices'

export function AnchorHeightItem({
  deviceId,
  deviceName,
  placement
}: {
  deviceId: string
  deviceName: string
  placement: AnchorPlacementResponse
}) {
  const { setPlacement } = useDeviceMutations()

  return (
    <HeightItem
      value={placement.z_m}
      title="Anchor height"
      description={`How high ${deviceName} hangs above the floor of this map.`}
      min={setDevicePlacementBodyZMOneMin}
      max={setDevicePlacementBodyZMOneMax}
      mutation={{
        save: (height, onSuccess) =>
          setPlacement.mutate(
            {
              deviceId,
              data: {
                map_id: placement.map_id,
                x_m: placement.x_m,
                y_m: placement.y_m,
                z_m: height
              }
            },
            { onSuccess }
          ),
        reset: setPlacement.reset,
        isPending: setPlacement.isPending,
        error: setPlacement.error
      }}
    />
  )
}
