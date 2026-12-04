import { http } from 'msw'

import {
  DeleteDeviceParams,
  DeleteDevicePlacementParams,
  GetDeviceParams,
  GetScanConfigParams,
  ListDevicesQueryParams,
  PinDeviceBody,
  PinDeviceParams,
  RequestWifiScanParams,
  SetScanConfigBody,
  SetScanConfigParams,
  SetDevicePlacementBody,
  SetDevicePlacementParams,
  SetTagHeightBody,
  SetTagHeightParams,
  UnpinDeviceParams
} from '@/api/generated/devices/devices.zod'
import {
  DeviceType,
  type AnchorPlacementResponse,
  type DeviceResponse
} from '@/api/generated/model'
import { WIFI_SCANS_TOPIC } from '@/lib/ws-topics'
import { db, now, unpinned, withPin } from '@/mocks/db/db'
import { wifiScanOf, withDeviceState, withLastMeasurement } from '@/mocks/db/series'
import { publishMockEvent } from '@/mocks/handlers/ws'
import {
  anchorPlacementNotFound,
  deviceNotFound,
  mapHasNoScale,
  mapNotFound,
  notAnAnchor,
  notATag,
  placementOutOfBounds,
  tagHeightNotATag,
  wifiNetworkNotFound
} from '@/mocks/http/errors'
import { json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

// The height the backend gives a new placement.
const DEFAULT_ANCHOR_HEIGHT_M = 0

// How long a mock tag takes to scan and answer.
const SCAN_DURATION_MS = 1_500

// find_tag of the backend's WifiScanService.
function findTag(deviceId: string): { tag: DeviceResponse } | { response: Response } {
  const device = db.devices.get(deviceId)
  if (!device) {
    return { response: deviceNotFound() }
  }
  return device.type === DeviceType.tag ? { tag: device } : { response: notATag() }
}

function scanNetworks(deviceId: string) {
  return (db.scanConfigs.get(deviceId) ?? []).flatMap((networkId) => {
    const network = db.networks.get(networkId)
    return network ? [withLastMeasurement(network)] : []
  })
}

export const deviceHandlers = [
  // map_id lists the devices pinned to that map.
  http.get(api('/devices'), async ({ request }) => {
    await latency()
    const input = await validate({
      query: { schema: ListDevicesQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const { type, map_id: mapId } = input.query
    return json(
      [...db.devices.values()]
        .filter(
          (device) => (!type || device.type === type) && (!mapId || device.pinned_map_id === mapId)
        )
        .map(withDeviceState)
    )
  }),

  http.get(api('/devices/:device_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetDeviceParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    return device ? json(withDeviceState(device)) : deviceNotFound()
  }),

  // set_placement of the backend checks the device, its type, the map, the scale and the bounds, in
  // that order.
  http.put(api('/devices/:device_id/placements/:map_id'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetDevicePlacementParams, value: params },
      body: { schema: SetDevicePlacementBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }
    if (device.type !== DeviceType.anchor) {
      return notAnAnchor()
    }
    const map = db.maps.get(input.params.map_id)
    if (!map) {
      return mapNotFound()
    }
    if (map.width_m === null || map.height_m === null) {
      return mapHasNoScale()
    }
    if (input.body.x_m > map.width_m || input.body.y_m > map.height_m) {
      return placementOutOfBounds()
    }

    const previous = device.placements.find((item) => item.map_id === map.id)
    const placement: AnchorPlacementResponse = {
      ...input.body,
      map_id: map.id,
      z_m: input.body.z_m ?? previous?.z_m ?? DEFAULT_ANCHOR_HEIGHT_M,
      updated_at: now()
    }
    const placements = [...device.placements.filter((item) => item !== previous), placement]
    db.devices.set(device.id, withPin(device, { pinned_map_id: map.id, placements }))
    return json(placement)
  }),

  http.put(api('/devices/:device_id/height'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetTagHeightParams, value: params },
      body: { schema: SetTagHeightBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }
    if (device.type !== DeviceType.tag) {
      return tagHeightNotATag()
    }
    const updated = { ...device, height_m: input.body.height_m }
    db.devices.set(device.id, updated)
    return json(withDeviceState(updated))
  }),

  // Like the backend's cascade: the scans, placements and scan filter go with the device.
  http.delete(api('/devices/:device_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: DeleteDeviceParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const deviceId = input.params.device_id
    if (!db.devices.delete(deviceId)) {
      return deviceNotFound()
    }
    db.scanConfigs.delete(deviceId)
    for (const [mapId, scans] of db.wifiScans) {
      db.wifiScans.set(
        mapId,
        scans.filter((scan) => scan.device_id !== deviceId)
      )
    }
    return noContent()
  }),

  http.delete(api('/devices/:device_id/placements/:map_id'), async ({ params }) => {
    await latency()
    const input = await validate({
      params: { schema: DeleteDevicePlacementParams, value: params }
    })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }
    const mapId = input.params.map_id
    if (!device.placements.some((item) => item.map_id === mapId)) {
      return anchorPlacementNotFound()
    }

    db.devices.set(
      device.id,
      withPin(device, {
        pinned_map_id: device.pinned_map_id === mapId ? null : device.pinned_map_id,
        placements: device.placements.filter((item) => item.map_id !== mapId)
      })
    )
    return noContent()
  }),

  // An anchor can only be pinned to a map it has a placement on.
  http.put(api('/devices/:device_id/pin'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: PinDeviceParams, value: params },
      body: { schema: PinDeviceBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }
    const mapId = input.body.map_id
    if (!db.maps.has(mapId)) {
      return mapNotFound()
    }
    if (
      device.type === DeviceType.anchor &&
      !device.placements.some((item) => item.map_id === mapId)
    ) {
      return anchorPlacementNotFound()
    }

    const pinned = withPin(device, { pinned_map_id: mapId })
    db.devices.set(device.id, pinned)
    return json(withDeviceState(pinned))
  }),

  http.delete(api('/devices/:device_id/pin'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: UnpinDeviceParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }

    const next = unpinned(device)
    db.devices.set(device.id, next)
    return json(withDeviceState(next))
  }),

  // The mock broker is always up, so the 503 of the backend never happens here.
  http.post(api('/devices/:device_id/scan'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: RequestWifiScanParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const found = findTag(input.params.device_id)
    if ('response' in found) {
      return found.response
    }

    const deviceId = found.tag.id
    window.setTimeout(() => {
      if (db.devices.has(deviceId)) {
        publishMockEvent(WIFI_SCANS_TOPIC, {
          type: 'wifi_scan',
          device_id: deviceId,
          networks: wifiScanOf(deviceId)
        })
      }
    }, SCAN_DURATION_MS)
    return json(null, 202)
  }),

  http.get(api('/devices/:device_id/scan-config'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetScanConfigParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const found = findTag(input.params.device_id)
    return 'response' in found ? found.response : json(scanNetworks(found.tag.id))
  }),

  // Like the backend: repeated ids count once, and an unknown network rejects the whole list.
  http.put(api('/devices/:device_id/scan-config'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetScanConfigParams, value: params },
      body: { schema: SetScanConfigBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const found = findTag(input.params.device_id)
    if ('response' in found) {
      return found.response
    }

    const networkIds = [...new Set(input.body.wifi_network_ids)]
    if (networkIds.some((networkId) => !db.networks.has(networkId))) {
      return wifiNetworkNotFound()
    }

    db.scanConfigs.set(found.tag.id, networkIds)
    return json(scanNetworks(found.tag.id))
  })
]
