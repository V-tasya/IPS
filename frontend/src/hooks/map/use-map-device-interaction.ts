import { useCallback, useEffect, useRef, useState } from 'react'

import { DeviceType } from '@/api/generated/model'
import { useMapDevices } from '@/hooks/map/use-map-devices'
import { useMapLayers } from '@/hooks/map/use-map-layers'
import { clampUnit } from '@/lib/map/device-position'
import { unitToWorld, type MapPoint, type MapView } from '@/lib/map/map-geometry'
import { useSelectionStore } from '@/stores/data/selection-store'
import { useDevicePositionStore } from '@/stores/ui/device-position-store'

// Selecting devices on the map, moving anchors and bringing a device into view.
export function useMapDeviceInteraction(
  view: MapView,
  centerOn: (x: number, y: number) => void,
  toWorld: (point: MapPoint | null) => MapPoint | null
) {
  const devices = useMapDevices()
  const { visible } = useMapLayers()
  const selectedDeviceId = useSelectionStore((state) => state.selectedDeviceId)
  const ping = useDevicePositionStore((state) => state.ping)
  const [dragging, setDragging] = useState(false)
  const worldWidth = view.world.width
  const worldHeight = view.world.height
  // Pointer handlers and the ping effect read what the last render saw without depending on it.
  const latestRef = useRef({ devices, view, centerOn })

  useEffect(() => {
    latestRef.current = { devices, view, centerOn }
  }, [centerOn, devices, view])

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
      nx: clampUnit(current.nx + dx / scale / world.width),
      ny: clampUnit(current.ny + dy / scale / world.height)
    })
    setDragging(true)
  }, [])

  const onDeviceDragEnd = useCallback(() => {
    setDragging(false)
  }, [])

  const placeDevice = useCallback(
    (id: string, point: MapPoint | null) => {
      const worldPoint = toWorld(point)
      if (!worldPoint) {
        return
      }

      useSelectionStore.getState().selectDevice(id)
      useDevicePositionStore.getState().setPosition(id, {
        nx: clampUnit(worldPoint.x / worldWidth),
        ny: clampUnit(worldPoint.y / worldHeight)
      })
    },
    [toWorld, worldHeight, worldWidth]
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
