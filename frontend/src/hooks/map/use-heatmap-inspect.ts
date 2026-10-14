import { useMemo } from 'react'

import { useMapLayers } from '@/hooks/map/use-map-layers'
import {
  useChannelHeatmap,
  useHeatmapNetworks,
  useHeatmapSamples
} from '@/hooks/map/use-wifi-heatmap'
import { rssiAt, type RssiSample } from '@/lib/heatmap/heatmap'
import {
  channelRssiRow,
  channelScanRows,
  cursorRssiRows,
  scanRssiRows,
  type RssiInspectRow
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

export type RssiInspectTarget = {
  left: number
  top: number
  rows: RssiInspectRow[]
}

// What the heatmap draws, and the values it shows under the cursor and on a scanned point.
export function useHeatmapInspect(view: MapView, cursorPoint: MapPoint | null) {
  const { visible } = useMapLayers()
  const showCursorRssi = useHeatmapStore((state) => state.showCursorRssi)
  const showScanPoints = useHeatmapStore((state) => state.showScanPoints)
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const dotSize = useSettingsStore((state) => state.scanPoints.size)
  const { networks, accessPoints } = useHeatmapNetworks()
  const channelMode = visible.channelHeatmap
  const used = visible.heatmap || channelMode || showCursorRssi || showScanPoints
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

  const cursorBox = useMemo((): RssiInspectTarget | null => {
    const world = showCursorRssi ? screenToWorld(cursorPoint, view) : null
    if (!world || !cursorPoint) {
      return null
    }

    const rows = !channelMode
      ? cursorRssiRows(inspect, rssiSamplesByNetwork, rssiSamples, world.x, world.y)
      : rssiSamples.length > 0
        ? [channelRssiRow(channel, rssiAt(rssiSamples, world.x, world.y))]
        : []
    return rows.length > 0 ? { left: cursorPoint.x, top: cursorPoint.y, rows } : null
  }, [
    channel,
    channelMode,
    cursorPoint,
    inspect,
    rssiSamples,
    rssiSamplesByNetwork,
    showCursorRssi,
    view
  ])

  const hoveredSample = useMemo(() => {
    const world = showScanPoints && !showCursorRssi ? toWorldPoint(cursorPoint, view) : null
    return world ? nearestPoint(scanPoints, world, view.world, dotSize) : null
  }, [cursorPoint, dotSize, scanPoints, showCursorRssi, showScanPoints, view])

  const sampleRows = (sample: HeatmapSamplePoint) => {
    const scanned = scans.find((scan) => scan.id === sample.id)?.readings ?? []
    if (!channelMode) {
      return scanRssiRows(inspect, showAllNetworks ? scanned : sample.readings)
    }

    const rows = channelScanRows(networks, scanned, channel)
    return rows.length > 0 ? rows : [channelRssiRow(channel, sample.readings[0].rssi)]
  }

  const samplePosition = hoveredSample
    ? worldToScreen(unitToWorld(hoveredSample, view.world), view)
    : null
  const sampleBox: RssiInspectTarget | null =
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
