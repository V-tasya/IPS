import { useCallback, useEffect, useRef, useState } from 'react'

import { errorMessage } from '@/api/error'
import { DeviceType } from '@/api/generated/model'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useMapDevices } from '@/hooks/map/use-map-devices'
import { useMapLayers } from '@/hooks/map/use-map-layers'
import { unitToMeters, type UnitPoint } from '@/lib/map/device-position'
import { unitToWorld, type MapPoint, type MapView } from '@/lib/map/map-geometry'
import { clamp01 } from '@/lib/math'
import { toast } from '@/lib/toast'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'

// Selecting devices on the map, moving anchors and bringing a device into view.
export function useMapDeviceInteraction(
  view: MapView,
  centerOn: (x: number, y: number) => void,
  toWorld: (point: MapPoint | null) => MapPoint | null
) {
  const devices = useMapDevices()
  const { map } = useActiveMap()
  const { visible } = useMapLayers()
  const { mutateAsync: setPlacement } = useDeviceMutations().setPlacement
  const selectedDeviceId = useSelectionStore((state) => state.selectedDeviceId)
  const ping = useDevicePositionStore((state) => state.ping)
  const [dragging, setDragging] = useState(false)
  const worldWidth = view.world.width
  const worldHeight = view.world.height
  // Pointer handlers and the ping effect read what the last render saw without depending on it.
  const latestRef = useRef({ devices, map, view, centerOn })

  useEffect(() => {
    latestRef.current = { devices, map, view, centerOn }
  }, [centerOn, devices, map, view])

  // The moved marker stays in the store until the cache has the saved placement, so it does not
  // jump back on the way. A failed save puts the anchor back where it was.
  const saveAnchor = useCallback(
    async (id: string, point: UnitPoint) => {
      const activeMap = latestRef.current.map
      const meters = activeMap && unitToMeters(point, activeMap)
      try {
        if (activeMap && meters) {
          await setPlacement({ deviceId: id, data: { map_id: activeMap.id, ...meters } })
        }
      } catch (error) {
        toast.error(errorMessage(error))
      } finally {
        useDevicePositionStore.getState().clearPosition(id, point)
      }
    },
    [setPlacement]
  )

  useEffect(() => {
    if (!ping || worldWidth <= 0 || worldHeight <= 0) {
      return
    }

    const latest = latestRef.current
    const device = latest.devices.find((item) => item.device.id === ping.id)
    if (!device) {
      return
    }

    const point = unitToWorld(device, { width: worldWidth, height: worldHeight })
    latest.centerOn(point.x, point.y)
  }, [ping, worldHeight, worldWidth])

  const onDevicePointerDown = useCallback((id: string) => {
    const selection = useSelectionStore.getState()
    if (selection.selectedDeviceId === id) {
      return 'armed'
    }

    selection.selectDevice(id)
    return 'select'
  }, [])

  const onDeviceClick = useCallback((id: string) => {
    const selection = useSelectionStore.getState()
    selection.selectDevice(selection.selectedDeviceId === id ? null : id)
  }, [])

  const onBackgroundClick = useCallback(() => {
    useSelectionStore.getState().selectDevice(null)
  }, [])

  const onDeviceDragBy = useCallback((dx: number, dy: number) => {
    const id = useSelectionStore.getState().selectedDeviceId
    const { scale, world } = latestRef.current.view
    if (!id || scale === 0 || world.width === 0 || world.height === 0) {
      return
    }

    const mapDevice = latestRef.current.devices.find((item) => item.device.id === id)
    if (mapDevice?.device.type !== DeviceType.anchor) {
      return
    }

    // The store is ahead of the last render during a fast drag.
    const positionStore = useDevicePositionStore.getState()
    const current = positionStore.positions[id] ?? mapDevice

    positionStore.setPosition(id, {
      nx: clamp01(current.nx + dx / scale / world.width),
      ny: clamp01(current.ny + dy / scale / world.height)
    })
    setDragging(true)
  }, [])

  const onDeviceDragEnd = useCallback(() => {
    setDragging(false)

    const id = useSelectionStore.getState().selectedDeviceId
    const point = id ? useDevicePositionStore.getState().positions[id] : undefined
    if (id && point) {
      void saveAnchor(id, point)
    }
  }, [saveAnchor])

  const placeDevice = useCallback(
    (id: string, point: MapPoint | null) => {
      const worldPoint = toWorld(point)
      if (!worldPoint) {
        return
      }

      const unitPoint = {
        nx: clamp01(worldPoint.x / worldWidth),
        ny: clamp01(worldPoint.y / worldHeight)
      }
      useSelectionStore.getState().selectDevice(id)
      useDevicePositionStore.getState().setPosition(id, unitPoint)
      void saveAnchor(id, unitPoint)
    },
    [saveAnchor, toWorld, worldHeight, worldWidth]
  )

  const selectedDevice =
    devices.find(
      ({ device }) =>
        device.id === selectedDeviceId &&
        (device.type === DeviceType.anchor ? visible.anchors : visible.tags)
    ) ?? null

  return {
    devices,
    selectedDevice,
    dragging,
    onDevicePointerDown,
    onDeviceClick,
    onBackgroundClick,
    onDeviceDragBy,
    onDeviceDragEnd,
    placeDevice
  }
}
