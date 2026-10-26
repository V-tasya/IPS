import { http } from 'msw'

import {
  CreateDeviceBody,
  DeleteDeviceParams,
  DeleteDevicePlacementParams,
  GetDeviceParams,
  ListDevicesQueryParams,
  SetDevicePlacementBody,
  SetDevicePlacementParams,
  UpdateDeviceBody,
  UpdateDeviceParams
} from '@/api/generated/devices/devices.zod'
import {
  DeviceType,
  type AnchorPlacementResponse,
  type DeviceResponse
} from '@/api/generated/model'
import { db, isMacTaken, normalizeMac, now } from '@/mocks/db/db'
import {
  anchorPlacementNotFound,
  deviceMacTaken,
  deviceNotFound,
  mapNotFound,
  notAnAnchor,
  placementOutOfBounds
} from '@/mocks/http/errors'
import { created, json, latency, noContent } from '@/mocks/http/responses'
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
      [...db.devices.values()].filter(
        (device) =>
          (!type || device.type === type) && (!mapId || device.placement?.map_id === mapId)
      )
    )
  }),

  http.post(api('/devices'), async ({ request }) => {
    await latency()
    const input = await validate({ body: { schema: CreateDeviceBody, request } })
    if (!input.ok) {
      return input.response
    }

    if (isMacTaken(input.body.mac)) {
      return deviceMacTaken()
    }

    const timestamp = now()
    const device: DeviceResponse = {
      id: crypto.randomUUID(),
      mac: normalizeMac(input.body.mac),
      name: input.body.name ?? null,
      type: input.body.type,
      placement: null,
      created_at: timestamp,
      updated_at: timestamp
    }
    db.devices.set(device.id, device)
    return created(device)
  }),

  http.get(api('/devices/:device_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: GetDeviceParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    return device ? json(device) : deviceNotFound()
  }),

  // A missing field stays as it is, `null` clears the name.
  http.patch(api('/devices/:device_id'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: UpdateDeviceParams, value: params },
      body: { schema: UpdateDeviceBody, request }
    })
    if (!input.ok) {
      return input.response
    }

    const device = db.devices.get(input.params.device_id)
    if (!device) {
      return deviceNotFound()
    }

    const updated: DeviceResponse = {
      ...device,
      ...('name' in input.body ? { name: input.body.name ?? null } : {}),
      updated_at: now()
    }
    db.devices.set(device.id, updated)
    return json(updated)
  }),

  http.delete(api('/devices/:device_id'), async ({ params }) => {
    await latency()
    const input = await validate({ params: { schema: DeleteDeviceParams, value: params } })
    if (!input.ok) {
      return input.response
    }

    if (!db.devices.delete(input.params.device_id)) {
      return deviceNotFound()
    }
    return noContent()
  }),

  // set_placement of the backend checks the device, its type, the map and the bounds, in that order.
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
