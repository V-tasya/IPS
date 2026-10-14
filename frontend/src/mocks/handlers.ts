import { http } from 'msw'

import { deviceHandlers } from '@/mocks/handlers/devices'
import { healthHandlers } from '@/mocks/handlers/health'
import { mapHandlers } from '@/mocks/handlers/maps'
import { positioningHandlers } from '@/mocks/handlers/positioning'
import { positioningConfigHandlers } from '@/mocks/handlers/positioning-configs'
import { telemetryHandlers } from '@/mocks/handlers/telemetry'
import { wifiNetworkHandlers } from '@/mocks/handlers/wifi-networks'
import { wsHandlers } from '@/mocks/handlers/ws'
import { internalError } from '@/mocks/http/errors'
import { latency } from '@/mocks/http/responses'
import { api } from '@/mocks/http/routes'
import { scenario } from '@/mocks/scenario'

// In the error scenario every REST call fails the way an unexpected backend error does.
const failEverything = http.all(api('/*'), async () => {
  await latency()
  return internalError()
})

export const handlers = [
  ...(scenario === 'error' ? [failEverything] : []),
  ...healthHandlers,
  ...mapHandlers,
  ...positioningConfigHandlers,
  ...deviceHandlers,
  ...telemetryHandlers,
  ...positioningHandlers,
  ...wifiNetworkHandlers,
  ...wsHandlers
]
