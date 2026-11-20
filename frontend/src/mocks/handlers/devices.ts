import { http } from 'msw'

import {
  DeleteDevicePlacementParams,
  GetDeviceParams,
  ListDevicesQueryParams,
  SetDevicePlacementBody,
  SetDevicePlacementParams
} from '@/api/generated/devices/devices.zod'
import { DeviceType, type AnchorPlacementResponse } from '@/api/generated/model'
import { db, now } from '@/mocks/db/db'
import { withDeviceState } from '@/mocks/db/series'
import {
  anchorPlacementNotFound,
  deviceNotFound,
  mapHasNoScale,
  mapNotFound,
  notAnAnchor,
  placementOutOfBounds
} from '@/mocks/http/errors'
import { json, latency, noContent } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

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

    const placement: AnchorPlacementResponse = { ...input.body, updated_at: now() }
    db.devices.set(device.id, { ...device, placement })
    return json(placement)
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
  })
]
