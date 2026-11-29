import { http } from 'msw'

import {
  DeleteDevicePlacementParams,
  GetDeviceParams,
  GetScanConfigParams,
  ListDevicesQueryParams,
  RequestWifiScanParams,
  SetScanConfigBody,
  SetScanConfigParams,
  SetDevicePlacementBody,
  SetDevicePlacementParams,
  SetTagHeightBody,
  SetTagHeightParams
} from '@/api/generated/devices/devices.zod'
import { SetAnchorHeightBody, SetAnchorHeightParams } from '@/api/generated/maps/maps.zod'
import {
  DeviceType,
  type AnchorPlacementResponse,
  type DeviceResponse
} from '@/api/generated/model'
import { WIFI_SCANS_TOPIC } from '@/lib/ws-topics'
import { db, now } from '@/mocks/db/db'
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
  // map_id lists the anchors placed on that map.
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
          (device) =>
            (!type || device.type === type) && (!mapId || device.placement?.map_id === mapId)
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
  http.put(api('/devices/:device_id/placement'), async ({ params, request }) => {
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
    const map = db.maps.get(input.body.map_id)
    if (!map) {
      return mapNotFound()
    }
    if (map.width_m === null || map.height_m === null) {
      return mapHasNoScale()
    }
    if (input.body.x_m > map.width_m || input.body.y_m > map.height_m) {
      return placementOutOfBounds()
    }

    const placement: AnchorPlacementResponse = {
      ...input.body,
      z_m: input.body.z_m ?? device.placement?.z_m ?? DEFAULT_ANCHOR_HEIGHT_M,
      updated_at: now()
    }
    db.devices.set(device.id, { ...device, placement })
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

  http.put(api('/maps/:map_id/anchor-height'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: SetAnchorHeightParams, value: params },
      body: { schema: SetAnchorHeightBody, request }
    })
    if (!input.ok) {
      return input.response
    }
    if (!db.maps.has(input.params.map_id)) {
      return mapNotFound()
    }

    for (const device of db.devices.values()) {
      if (device.placement?.map_id === input.params.map_id) {
        db.devices.set(device.id, {
          ...device,
          placement: { ...device.placement, z_m: input.body.z_m, updated_at: now() }
        })
      }
    }
    return noContent()
  }),

  http.delete(api('/devices/:device_id/placement'), async ({ params }) => {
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
    if (!device.placement) {
      return anchorPlacementNotFound()
    }

    db.devices.set(device.id, { ...device, placement: null })
    return noContent()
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
