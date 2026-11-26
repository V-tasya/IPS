import { useMemo } from 'react'

import { useGetWifiScans } from '@/api/generated/maps/maps'
import { getWifiScansQueryLimitMax } from '@/api/generated/maps/maps.zod'
import type { WifiNetworkResponse } from '@/api/generated/model'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useWifiNetworks } from '@/hooks/api/use-wifi-networks'
import { useFallbackRefetchInterval } from '@/hooks/ws/use-fallback-refetch-interval'
import { useMapWifiScanEvents } from '@/hooks/ws/use-map-wifi-scan-events'
import {
  detectedSamples,
  samplesOfNetworks,
  type HeatmapSamplePoint
} from '@/lib/heatmap/heatmap-samples'
import { metersToUnit } from '@/lib/map/device-position'
import { channelRanking, channelSamples } from '@/lib/wifi/channels'
import { wifiAccessPoints, wifiHeatmapOptions } from '@/lib/wifi/networks'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'

// Older scans are left out until the list is paged.
const SCANS_PARAMS = { limit: getWifiScansQueryLimitMax }
const NO_NETWORKS: WifiNetworkResponse[] = []

export function useHeatmapNetworks() {
  const networks = useWifiNetworks().data ?? NO_NETWORKS
  const networkId = useHeatmapStore((state) => state.networkId)
  const mergeSsid = useHeatmapStore((state) => state.mergeSsid)
  const setNetworkId = useHeatmapStore((state) => state.setNetworkId)
  const setMergeSsid = useHeatmapStore((state) => state.setMergeSsid)

  const { options, accessPoints } = useMemo(() => {
    const chosen = networks.find((network) => network.id === networkId) ?? networks.at(0)
    return {
      options: wifiHeatmapOptions(networks, mergeSsid),
      accessPoints: !chosen
        ? NO_NETWORKS
        : mergeSsid
          ? wifiAccessPoints(networks, chosen)
          : [chosen]
    }
  }, [mergeSsid, networkId, networks])

  // With access points merged, the first one stands for the whole SSID in the list of options.
  return {
    networks,
    options,
    accessPoints,
    selectedId: accessPoints.at(0)?.id ?? null,
    mergeSsid,
    setNetworkId,
    setMergeSsid
  }
}

// A scan is where the tag was and how strong each network was there. It carries every network, so
// choosing another network or channel does not wait for a request.
function useHeatmapScans(enabled: boolean) {
  const { map } = useActiveMap()
  const mapId = map?.id ?? ''
  const refetchInterval = useFallbackRefetchInterval()
  useMapWifiScanEvents(enabled ? mapId : '', SCANS_PARAMS)
  const scans = useGetWifiScans(mapId, SCANS_PARAMS, {
    query: { enabled: enabled && map !== null, refetchInterval }
  })

  return useMemo(() => {
    if (!map || !scans.data) {
      return []
    }

    return scans.data.flatMap((scan): HeatmapSamplePoint[] => {
      const point = metersToUnit(scan, map)
      if (!point) {
        return []
      }

      const readings = scan.readings.map((reading) => ({
        networkId: reading.wifi_network_id,
        rssi: reading.rssi_dbm
      }))
      return [{ id: scan.id, ...point, readings }]
    })
  }, [map, scans.data])
}

export function useHeatmapSamples(enabled: boolean) {
  const { accessPoints } = useHeatmapNetworks()
  const scans = useHeatmapScans(enabled)

  const samples = useMemo(
    () => samplesOfNetworks(scans, new Set(accessPoints.map((network) => network.id))),
    [accessPoints, scans]
  )

  const detected = useMemo(() => detectedSamples(samples), [samples])

  return { scans, samples, detected }
}

export function useChannelHeatmap(enabled: boolean) {
  const networks = useWifiNetworks().data ?? NO_NETWORKS
  const channel = useHeatmapStore((state) => state.channel)
  const setChannel = useHeatmapStore((state) => state.setChannel)
  const scans = useHeatmapScans(enabled)

  const samples = useMemo(
    () => channelSamples(scans, networks, channel),
    [channel, networks, scans]
  )
  const ranking = useMemo(() => channelRanking(scans, networks), [networks, scans])

  return { channel, setChannel, samples, ranking }
}
