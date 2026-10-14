import { useQueryClient } from '@tanstack/react-query'

import {
  getGetDeviceQueryKey,
  getListDevicesQueryKey,
  useCreateDevice,
  useDeleteDevice,
  useDeleteDevicePlacement,
  useGetDevice,
  useListDevices,
  useSetDevicePlacement,
  useUpdateDevice
} from '@/api/generated/devices/devices'
import type { DeviceType } from '@/api/generated/model/deviceType'
import type { ListDevicesParams } from '@/api/generated/model/listDevicesParams'
import { useSelectionStore } from '@/stores/data/selection-store'

export function useDeviceList(filter?: { type?: DeviceType; mapId?: string }) {
  const params: ListDevicesParams = {}
  if (filter?.type) {
    params.type = filter.type
  }
  if (filter?.mapId) {
    params.map_id = filter.mapId
  }

  return useListDevices(Object.keys(params).length > 0 ? params : undefined)
}

export function useDeviceMutations() {
  const queryClient = useQueryClient()

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: getListDevicesQueryKey() })
  }
  const refreshOne = (deviceId: string) => {
    refresh()
    void queryClient.invalidateQueries({ queryKey: getGetDeviceQueryKey(deviceId) })
  }

  const createDevice = useCreateDevice({ mutation: { onSuccess: refresh } })
  const updateDevice = useUpdateDevice({
    mutation: { onSuccess: (_device, variables) => refreshOne(variables.deviceId) }
  })
  const deleteDevice = useDeleteDevice({
    mutation: { onSuccess: (_device, variables) => refreshOne(variables.deviceId) }
  })
  const setPlacement = useSetDevicePlacement({
    mutation: { onSuccess: (_placement, variables) => refreshOne(variables.deviceId) }
  })
  const deletePlacement = useDeleteDevicePlacement({
    mutation: { onSuccess: (_placement, variables) => refreshOne(variables.deviceId) }
  })

  return { createDevice, updateDevice, deleteDevice, setPlacement, deletePlacement }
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
