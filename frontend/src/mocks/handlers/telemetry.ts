import { http } from 'msw'

import {
  ListDeviceTelemetryParams,
  ListDeviceTelemetryQueryParams
} from '@/api/generated/devices/devices.zod'
import { db } from '@/mocks/db/db'
import { telemetryOf } from '@/mocks/db/series'
import { deviceNotFound } from '@/mocks/http/errors'
import { page } from '@/mocks/http/paging'
import { json, latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

export const telemetryHandlers = [
  http.get(api('/devices/:device_id/telemetry'), async ({ params, request }) => {
    await latency()
    const input = await validate({
      params: { schema: ListDeviceTelemetryParams, value: params },
      query: { schema: ListDeviceTelemetryQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const deviceId = input.params.device_id
    if (!db.devices.has(deviceId)) {
      return deviceNotFound()
    }

    const { type, limit, before } = input.query
    const messages = telemetryOf(deviceId).filter((message) => !type || message.type === type)
    return json(page(messages, { limit, before }, (message) => message.reported_at))
  })
]
