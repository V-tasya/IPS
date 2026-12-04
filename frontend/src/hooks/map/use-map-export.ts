import type { Stage as KonvaStage } from 'konva/lib/Stage'
import type { RefObject } from 'react'

import { errorMessage } from '@/api/error'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useMapLayers } from '@/hooks/map/use-map-layers'
import { useHeatmapNetworks } from '@/hooks/map/use-wifi-heatmap'
import { formatDbm } from '@/lib/format'
import { RSSI_MAX_DBM, RSSI_MIN_DBM, rssiLegendColors } from '@/lib/heatmap/heatmap'
import { mapColorHex } from '@/lib/map/map-colors'
import {
  downloadCanvas,
  exportFileName,
  renderMapExport,
  type MapExportLegend
} from '@/lib/map/map-export'
import type { MapView } from '@/lib/map/map-geometry'
import { toast } from '@/lib/toast'
import { wifiNetworkLabel } from '@/lib/wifi/networks'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'
import { useSettingsStore } from '@/stores/ui/settings-store'

const STRONG = formatDbm(RSSI_MAX_DBM)
const WEAK = formatDbm(RSSI_MIN_DBM)

// Saves the map as a PNG with what is drawn on it now: the floor plan, the heatmap and the layers
// that are on, with the map, the network or channel and a legend under it.
export function useMapExport(stageRef: RefObject<KonvaStage | null>, view: MapView) {
  const { map } = useActiveMap()
  const { visible } = useMapLayers()
  const { accessPoints } = useHeatmapNetworks()
  const channel = useHeatmapStore((state) => state.channel)
  const { lowColor, highColor, intensity } = useSettingsStore((state) => state.heatmap)
  const network = accessPoints.at(0)

  const subject = visible.channelHeatmap
    ? `Channel ${channel}`
    : visible.heatmap && network
      ? wifiNetworkLabel(network)
      : null
  const low = mapColorHex(lowColor)
  const high = mapColorHex(highColor)
  const legend: MapExportLegend | null = visible.channelHeatmap
    ? {
        colors: rssiLegendColors(high, low, intensity).toReversed(),
        left: `Clear ${WEAK}`,
        right: `Busy ${STRONG}`
      }
    : subject
      ? {
          colors: rssiLegendColors(low, high, intensity),
          left: `Strong ${STRONG}`,
          right: `Weak ${WEAK}`
        }
      : null

  return async () => {
    const stage = stageRef.current
    if (!stage) {
      return
    }

    const date = new Date()
    const title = [map?.name ?? 'Map', subject, date.toLocaleString()].filter(Boolean).join(' · ')
    try {
      const canvas = renderMapExport(stage, view, { title, legend })
      const fileName = exportFileName([map?.name ?? 'map', subject ?? ''], date)
      await downloadCanvas(canvas, fileName)
      toast.success(`Map exported as ${fileName}`)
    } catch (error) {
      toast.error(`Could not export the map: ${errorMessage(error)}`)
    }
  }
}
