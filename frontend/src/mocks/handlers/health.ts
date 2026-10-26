import { http } from 'msw'

import { HealthStatus, type HealthResponse } from '@/api/generated/model'
import { json, latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'

export const MOCK_API_VERSION = 'mock'

export const healthHandlers = [
  http.get(api('/health'), async () => {
    await latency()
    const health: HealthResponse = {
      status: HealthStatus.ok,
      version: MOCK_API_VERSION,
      components: [{ name: 'database', status: HealthStatus.ok, latency_ms: 1 }]
    }
    return json(health)
  })
]
