import {
  setTagHeightBodyHeightMMax,
  setTagHeightBodyHeightMMin
} from '@/api/generated/devices/devices.zod'
import type { DeviceResponse } from '@/api/generated/model'
import { HeightItem } from '@/components/dashboard/devices/height-item'
import { useDeviceMutations } from '@/hooks/api/use-devices'

export function TagHeightItem({ device }: { device: DeviceResponse }) {
  const { setTagHeight } = useDeviceMutations()

  return (
    <HeightItem
      value={device.height_m}
      title="Tag height"
      description={`How high ${device.name} is carried above the floor. Its next positions use it.`}
      min={setTagHeightBodyHeightMMin}
      max={setTagHeightBodyHeightMMax}
      mutation={{
        save: (height, onSuccess) =>
          setTagHeight.mutate({ deviceId: device.id, data: { height_m: height } }, { onSuccess }),
        reset: setTagHeight.reset,
        isPending: setTagHeight.isPending,
        error: setTagHeight.error
      }}
    />
  )
}
