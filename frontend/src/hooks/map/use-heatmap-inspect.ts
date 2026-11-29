import { useCallback, useMemo, useState } from 'react'

import { DeviceType } from '@/api/generated/model'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useMapDevices } from '@/hooks/map/use-map-devices'
import { useMapLayers } from '@/hooks/map/use-map-layers'
import {
  useChannelHeatmap,
  useHeatmapNetworks,
  useHeatmapSamples
} from '@/hooks/map/use-wifi-heatmap'
import { useMediaQuery } from '@/hooks/ui/use-media-query'
import { PHONE_MEDIA_QUERY } from '@/lib/breakpoints'
import { heatmapRadius, rssiAt, type RssiSample } from '@/lib/heatmap/heatmap'
import {
  channelInspectRow,
  channelScanRows,
  cursorInspectRows,
  scanInspectRows,
  type HeatmapInspectRow
} from '@/lib/heatmap/heatmap-inspect'
import {
  detectedSamples,
  samplesOfNetworks,
  toRssiSamples,
  type HeatmapSamplePoint
} from '@/lib/heatmap/heatmap-samples'
import {
  nearestPoint,
  screenToWorld,
  toWorldPoint,
  unitToWorld,
  worldToScreen,
  type MapPoint,
  type MapView
} from '@/lib/map/map-geometry'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

export type HeatmapInspectTarget = {
  // What the box is about: the cursor, or a scanned point.
  id: string
  // Where the cursor or the dot is, in pixels of the map element.
  left: number
  top: number
  rows: HeatmapInspectRow[]
}

// How far from a dot a finger may land and still open it, in pixels of the screen.
const TAP_RADIUS_PX = 16

// What the heatmap draws, and the values it shows under the cursor and on a scanned point. A phone
// has no cursor: it shows no cursor values, and a dot opens when it is tapped.
export function useHeatmapInspect(view: MapView, cursorPoint: MapPoint | null) {
  const { visible } = useMapLayers()
  const phone = useMediaQuery(PHONE_MEDIA_QUERY)
  const showCursorValue = useHeatmapStore((state) => state.showCursorValue) && !phone
  const showScanPoints = useHeatmapStore((state) => state.showScanPoints)
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const dotSize = useSettingsStore((state) => state.scanPoints.size)
  const markerSize = useSettingsStore((state) => state.markers.size)
  const radiusM = useSettingsStore((state) => state.heatmap.radiusM)
  const { map } = useActiveMap()
  const devices = useMapDevices()
  const { networks, accessPoints } = useHeatmapNetworks()
  const channelMode = visible.channelHeatmap
  const used = visible.heatmap || channelMode || showCursorValue || showScanPoints
  const { scans, samples: networkSamples, detected } = useHeatmapSamples(used)
  const { channel, samples: channelSamples } = useChannelHeatmap(used)
  const samples = channelMode ? channelSamples : networkSamples
  // A network is drawn where it was seen. A channel was measured by every scan.
  const scanPoints = channelMode ? channelSamples : detected
  const worldWidth = view.world.width
  const worldHeight = view.world.height
  const reach = heatmapRadius(radiusM, map, worldWidth)

  const inspect = useMemo(
    () => ({ networks, selected: accessPoints, showAll: showAllNetworks }),
    [accessPoints, networks, showAllNetworks]
  )
  const rssiSamples = useMemo(
    () =>
      scanPoints.length > 0
        ? toRssiSamples(samples, { width: worldWidth, height: worldHeight })
        : [],
    [samples, scanPoints, worldHeight, worldWidth]
  )
  const rssiSamplesByNetwork = useMemo(() => {
    const size = { width: worldWidth, height: worldHeight }
    const byNetwork = new Map<string, RssiSample[]>()
    for (const network of networks) {
      const ofNetwork = samplesOfNetworks(scans, new Set([network.id]))
      if (detectedSamples(ofNetwork).length > 0) {
        byNetwork.set(network.id, toRssiSamples(ofNetwork, size))
      }
    }
    return byNetwork
  }, [networks, scans, worldHeight, worldWidth])

  // The values the cursor box shows for a point of the map.
  const rowsAt = useCallback(
    (world: MapPoint): HeatmapInspectRow[] => {
      if (!channelMode) {
        return cursorInspectRows(
          inspect,
          rssiSamplesByNetwork,
          rssiSamples,
          world.x,
          world.y,
          reach
        )
      }

      return rssiSamples.length > 0
        ? [channelInspectRow(channel, rssiAt(rssiSamples, world.x, world.y, reach))]
        : []
    },
    [channel, channelMode, inspect, reach, rssiSamples, rssiSamplesByNetwork]
  )

  const cursorBox = useMemo((): HeatmapInspectTarget | null => {
    const world = showCursorValue ? screenToWorld(cursorPoint, view) : null
    if (!world || !cursorPoint) {
      return null
    }

    const rows = rowsAt(world)
    return rows.length > 0 ? { id: 'cursor', left: cursorPoint.x, top: cursorPoint.y, rows } : null
  }, [cursorPoint, rowsAt, showCursorValue, view])

  const markers = useMemo(
    () =>
      devices.filter(({ device }) =>
        device.type === DeviceType.anchor ? visible.anchors : visible.tags
      ),
    [devices, visible.anchors, visible.tags]
  )
  // A marker drawn over a dot wins: pointing at it is about the device, not the scan.
  const sampleAt = useCallback(
    (world: MapPoint, radius: number) =>
      nearestPoint(markers, world, view.world, markerSize)
        ? null
        : nearestPoint(scanPoints, world, view.world, radius),
    [markerSize, markers, scanPoints, view.world]
  )

  const [tappedId, setTappedId] = useState<string | null>(null)
  const tapSample = (point: MapPoint) => {
    if (!phone || !showScanPoints) {
      return
    }

    const world = toWorldPoint(point, view)
    const sample = world ? sampleAt(world, Math.max(dotSize, TAP_RADIUS_PX / view.scale)) : null
    setTappedId((current) => (sample && sample.id !== current ? sample.id : null))
  }

  const hoveredSample = useMemo(() => {
    if (!showScanPoints) {
      return null
    }
    if (phone) {
      return scanPoints.find((sample) => sample.id === tappedId) ?? null
    }

    const world = showCursorValue ? null : toWorldPoint(cursorPoint, view)
    return world ? sampleAt(world, dotSize) : null
  }, [
    cursorPoint,
    dotSize,
    phone,
    sampleAt,
    scanPoints,
    showCursorValue,
    showScanPoints,
    tappedId,
    view
  ])

  const sampleRows = (sample: HeatmapSamplePoint) => {
    const scanned = scans.find((scan) => scan.id === sample.id)?.readings ?? []
    if (!channelMode) {
      return scanInspectRows(inspect, showAllNetworks ? scanned : sample.readings)
    }

    const rows = channelScanRows(networks, scanned, channel)
    return rows.length > 0 ? rows : [channelInspectRow(channel, sample.readings[0].rssi)]
  }

  const samplePosition = hoveredSample
    ? worldToScreen(unitToWorld(hoveredSample, view.world), view)
    : null
  const sampleBox: HeatmapInspectTarget | null =
    hoveredSample && samplePosition
      ? {
          id: hoveredSample.id,
          left: samplePosition.x,
          top: samplePosition.y,
          rows: sampleRows(hoveredSample)
        }
      : null

  return {
    samples,
    scanPoints,
    cursorBox,
    rowsAt,
    sampleBox,
    tapSample,
    detailed: showAllNetworks && !channelMode,
    inverted: channelMode
  }
}
