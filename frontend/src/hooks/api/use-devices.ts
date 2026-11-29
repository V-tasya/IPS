import { useQueryClient } from '@tanstack/react-query'

import {
  getGetDeviceQueryKey,
  getListDevicesQueryKey,
  useDeleteDevice,
  useDeleteDevicePlacement,
  useGetDevice,
  useListDevices,
  usePinDevice,
  useSetDevicePlacement,
  useSetTagHeight,
  useUnpinDevice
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

  const updateDevice = (deviceId: string, update: (device: DeviceResponse) => DeviceResponse) => {
    queryClient.setQueriesData<DeviceResponse[]>(
      { queryKey: getListDevicesQueryKey() },
      (devices) => devices?.map((device) => (device.id === deviceId ? update(device) : device))
    )
    refreshOne(deviceId)
  }

  // Placing an anchor also pins it to that map.
  const setPlacement = useSetDevicePlacement({
    mutation: {
      onSuccess: (placement, { deviceId, mapId }) =>
        updateDevice(deviceId, (device) => ({
          ...device,
          pinned_map_id: mapId,
          placement,
          placements: [...device.placements.filter((item) => item.map_id !== mapId), placement]
        }))
    }
  })
  const deletePlacement = useDeleteDevicePlacement({
    mutation: { onSuccess: (_placement, variables) => refreshOne(variables.deviceId) }
  })
  const pin = usePinDevice({
    mutation: { onSuccess: (device) => updateDevice(device.id, () => device) }
  })
  const unpin = useUnpinDevice({
    mutation: { onSuccess: (device) => updateDevice(device.id, () => device) }
  })
  const setTagHeight = useSetTagHeight({
    mutation: { onSuccess: (device) => updateDevice(device.id, () => device) }
  })

  // The device takes its positions and Wi-Fi readings with it, which most queries show.
  const deleteDevice = useDeleteDevice({
    mutation: {
      onSuccess: (_result, { deviceId }) => {
        queryClient.setQueriesData<DeviceResponse[]>(
          { queryKey: getListDevicesQueryKey() },
          (devices) => devices?.filter((device) => device.id !== deviceId)
        )
        queryClient.removeQueries({ queryKey: getGetDeviceQueryKey(deviceId) })
        if (useSelectionStore.getState().selectedDeviceId === deviceId) {
          useSelectionStore.getState().selectDevice(null)
        }
        void queryClient.invalidateQueries()
      }
    }
  })

  return { setPlacement, deletePlacement, pin, unpin, setTagHeight, deleteDevice }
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
