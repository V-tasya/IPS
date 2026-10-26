import { http } from 'msw'

import { ListTelemetryQueryParams } from '@/api/generated/telemetry/telemetry.zod'
import { db } from '@/mocks/db/db'
import { telemetryOf } from '@/mocks/db/series'
import { deviceNotFound } from '@/mocks/http/errors'
import { page } from '@/mocks/http/paging'
import { json, latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { validate } from '@/mocks/http/validation'

export const telemetryHandlers = [
  http.get(api('/telemetry'), async ({ request }) => {
    await latency()
    const input = await validate({
      query: { schema: ListTelemetryQueryParams, url: new URL(request.url) }
    })
    if (!input.ok) {
      return input.response
    }

    const { device_id: deviceId, type, limit, before } = input.query
    if (!db.devices.has(deviceId)) {
      return deviceNotFound()
    }
    const messages = telemetryOf(deviceId).filter((message) => !type || message.type === type)
    return json(page(messages, { limit, before }, (message) => message.reported_at))
  })
]
