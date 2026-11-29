import { useQueryClient } from '@tanstack/react-query'

import {
  getGetDeviceQueryKey,
  getListDevicesQueryKey,
  useDeleteDevicePlacement,
  useGetDevice,
  useListDevices,
  useSetDevicePlacement,
  useSetTagHeight
} from '@/api/generated/devices/devices'
import type { DeviceResponse } from '@/api/generated/model/deviceResponse'
import type { DeviceType } from '@/api/generated/model/deviceType'
import type { ListDevicesParams } from '@/api/generated/model/listDevicesParams'
import { useFallbackRefetchInterval } from '@/hooks/ws/use-fallback-refetch-interval'
import { useServiceEvents } from '@/hooks/ws/use-service-events'
import { useSelectionStore } from '@/stores/data/selection-store'

export function useDeviceList(filter?: { type?: DeviceType; mapId?: string }) {
  const refetchInterval = useFallbackRefetchInterval()
  useServiceEvents()

  const params: ListDevicesParams = {}
  if (filter?.type) {
    params.type = filter.type
  }
  if (filter?.mapId) {
    params.map_id = filter.mapId
  }

  return useListDevices(Object.keys(params).length > 0 ? params : undefined, {
    query: { refetchInterval }
  })
}

export function useDeviceMutations() {
  const queryClient = useQueryClient()

  const refreshOne = (deviceId: string) => {
    void queryClient.invalidateQueries({ queryKey: getListDevicesQueryKey() })
    void queryClient.invalidateQueries({ queryKey: getGetDeviceQueryKey(deviceId) })
  }

  const setPlacement = useSetDevicePlacement({
    mutation: {
      onSuccess: (placement, { deviceId }) => {
        queryClient.setQueriesData<DeviceResponse[]>(
          { queryKey: getListDevicesQueryKey() },
          (devices) =>
            devices?.map((device) => (device.id === deviceId ? { ...device, placement } : device))
        )
        refreshOne(deviceId)
      }
    }
  })
  const deletePlacement = useDeleteDevicePlacement({
    mutation: { onSuccess: (_placement, variables) => refreshOne(variables.deviceId) }
  })
  const setTagHeight = useSetTagHeight({
    mutation: {
      onSuccess: (updated) => {
        queryClient.setQueriesData<DeviceResponse[]>(
          { queryKey: getListDevicesQueryKey() },
          (devices) => devices?.map((device) => (device.id === updated.id ? updated : device))
        )
        refreshOne(updated.id)
      }
    }
  })

  return { setPlacement, deletePlacement, setTagHeight }
}

export function useDevice(deviceId: string | null) {
  return useGetDevice(deviceId ?? '', {
    query: { enabled: deviceId !== null && deviceId !== '' }
  })
}

export function useSelectedDevice() {
  const deviceId = useSelectionStore((state) => state.selectedDeviceId)
  const device = useDevice(deviceId)

  return { deviceId, device }
}
