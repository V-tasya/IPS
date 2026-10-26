import { http } from 'msw'

import {
  ListTagPositionsQueryParams,
  ListUwbMeasurementsQueryParams
} from '@/api/generated/positioning/positioning.zod'
import { db } from '@/mocks/db/db'
import { tagPositionsOf, uwbMeasurements } from '@/mocks/db/series'
import { deviceNotFound, mapNotFound } from '@/mocks/http/errors'
import { page } from '@/mocks/http/paging'
import { json, latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

export const positioningHandlers = [
  http.get(api('/positioning/tag-positions'), async ({ request }) => {
    await latency()
    const input = await validate({
      query: { schema: ListTagPositionsQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const { map_id: mapId, device_id: deviceId = null, limit, before } = input.query
    if (!db.maps.has(mapId)) {
      return mapNotFound()
    }
    if (deviceId !== null && !db.devices.has(deviceId)) {
      return deviceNotFound()
    }
    return json(
      page(tagPositionsOf(mapId, deviceId), { limit, before }, (position) => position.measured_at)
    )
  }),

  http.get(api('/positioning/uwb-measurements'), async ({ request }) => {
    await latency()
    const input = await validate({
      query: { schema: ListUwbMeasurementsQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const {
      anchor_device_id: anchorId = null,
      telemetry_message_id: messageId = null,
      limit,
      before
    } = input.query
    if (anchorId !== null && !db.devices.has(anchorId)) {
      return deviceNotFound()
    }

    const measurements = uwbMeasurements().filter(
      (measurement) =>
        (anchorId === null || measurement.anchor_device_id === anchorId) &&
        (messageId === null || measurement.telemetry_message_id === messageId)
    )
    return json(page(measurements, { limit, before }, (measurement) => measurement.measured_at))
  })
]
