import { useQueries } from '@tanstack/react-query'
import { useMemo } from 'react'

import type { WifiNetworkResponse } from '@/api/generated/model'
import { useListTagPositions } from '@/api/generated/positioning/positioning'
import { getListWifiMeasurementsQueryOptions } from '@/api/generated/wifi-networks/wifi-networks'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useWifiNetworks } from '@/hooks/api/use-wifi-networks'
import {
  detectedSamples,
  samplesOfNetworks,
  type HeatmapSamplePoint
} from '@/lib/heatmap/heatmap-samples'
import { metersToUnit } from '@/lib/map/device-position'
import { channelRanking, channelSamples } from '@/lib/wifi/channels'
import { wifiAccessPoints, wifiHeatmapOptions } from '@/lib/wifi/networks'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'

// The most one request returns. Older scans are left out until the lists are paged.
const PAGE_SIZE = 500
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

// A scan is where the tag was and how strong each network was there. A measurement and a tag
// position belong together when they come from the same message. Every network is loaded, so
// choosing another network or channel does not wait for a request.
function useHeatmapScans(enabled: boolean) {
  const { map } = useActiveMap()
  const networks = useWifiNetworks().data ?? NO_NETWORKS
  const positions = useListTagPositions(
    { map_id: map?.id ?? '', limit: PAGE_SIZE },
    { query: { enabled: enabled && map !== null } }
  )
  const measurements = useQueries({
    queries: networks.map((network) =>
      getListWifiMeasurementsQueryOptions(network.id, { limit: PAGE_SIZE }, { query: { enabled } })
    ),
    combine: (results) => results.map((result) => result.data)
  })

  return useMemo(() => {
    if (!map || !positions.data) {
      return []
    }

    const byPosition = new Map<string, HeatmapSamplePoint>()
    const positionByMessage = new Map(
      positions.data.map((position) => [position.telemetry_message_id, position])
    )
    for (const measurement of measurements.flatMap((items) => items ?? [])) {
      const position = positionByMessage.get(measurement.telemetry_message_id)
      if (!position) {
        continue
      }

      const reading = { networkId: measurement.wifi_network_id, rssi: measurement.rssi_dbm }
      const scan = byPosition.get(position.id)
      if (scan) {
        scan.readings.push(reading)
      } else {
        byPosition.set(position.id, {
          id: position.id,
          ...metersToUnit(position, map),
          readings: [reading]
        })
      }
    }
    return [...byPosition.values()]
  }, [map, measurements, positions.data])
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
