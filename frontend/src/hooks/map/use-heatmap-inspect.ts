import { useMemo } from 'react'

import { useMapLayers } from '@/hooks/map/use-map-layers'
import {
  useChannelHeatmap,
  useHeatmapNetworks,
  useHeatmapSamples
} from '@/hooks/map/use-wifi-heatmap'
import { rssiAt, type RssiSample } from '@/lib/heatmap/heatmap'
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
  left: number
  top: number
  rows: HeatmapInspectRow[]
}

// What the heatmap draws, and the values it shows under the cursor and on a scanned point.
export function useHeatmapInspect(view: MapView, cursorPoint: MapPoint | null) {
  const { visible } = useMapLayers()
  const showCursorValue = useHeatmapStore((state) => state.showCursorValue)
  const showScanPoints = useHeatmapStore((state) => state.showScanPoints)
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const dotSize = useSettingsStore((state) => state.scanPoints.size)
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

  const cursorBox = useMemo((): HeatmapInspectTarget | null => {
    const world = showCursorValue ? screenToWorld(cursorPoint, view) : null
    if (!world || !cursorPoint) {
      return null
    }

    const rows = !channelMode
      ? cursorInspectRows(inspect, rssiSamplesByNetwork, rssiSamples, world.x, world.y)
      : rssiSamples.length > 0
        ? [channelInspectRow(channel, rssiAt(rssiSamples, world.x, world.y))]
        : []
    return rows.length > 0 ? { left: cursorPoint.x, top: cursorPoint.y, rows } : null
  }, [
    channel,
    channelMode,
    cursorPoint,
    inspect,
    rssiSamples,
    rssiSamplesByNetwork,
    showCursorValue,
    view
  ])

  const hoveredSample = useMemo(() => {
    const world = showScanPoints && !showCursorValue ? toWorldPoint(cursorPoint, view) : null
    return world ? nearestPoint(scanPoints, world, view.world, dotSize) : null
  }, [cursorPoint, dotSize, scanPoints, showCursorValue, showScanPoints, view])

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
      ? { left: samplePosition.x, top: samplePosition.y, rows: sampleRows(hoveredSample) }
      : null

  return {
    samples,
    scanPoints,
    cursorBox,
    sampleBox,
    detailed: showAllNetworks && !channelMode,
    inverted: channelMode
  }
}
