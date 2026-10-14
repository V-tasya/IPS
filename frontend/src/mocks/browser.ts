import type { UnhandledFrameHandle } from 'msw'
import { setupWorker } from 'msw/browser'

import { seedDb } from '@/mocks/db/seed'
import { handlers } from '@/mocks/handlers'
import { scenario } from '@/mocks/scenario'

const REACTIVATE_INTERVAL_MS = 5_000

const worker = setupWorker(...handlers)

// The browser stops an idle service worker, for example when the tab stays in the background
// for a few minutes. The restarted worker has forgotten this tab and passes its requests to
// the backend, so the tab keeps registering itself.
function reactivate() {
  navigator.serviceWorker.controller?.postMessage('MOCK_ACTIVATE')
}

function frameUrl(frame: Parameters<Extract<UnhandledFrameHandle, Function>>[0]['frame']) {
  const data = frame.data as { request?: Request; connection?: { client: { url: URL } } }
  return new URL(data.request?.url ?? data.connection?.client.url ?? '', window.location.origin)
}

// A call to the API that no handler answers is a missing mock, not something to send to the
// backend. Everything else (Vite modules, HMR, fonts) passes through quietly.
const onUnhandledFrame: UnhandledFrameHandle = ({ frame, defaults }) => {
  if (frameUrl(frame).pathname.startsWith('/api/')) {
    defaults.error()
  }
}

export async function startMockWorker() {
  seedDb(scenario === 'empty' ? 'empty' : 'default')
  await worker.start({ onUnhandledFrame, quiet: true })
  console.info(`[MSW] Mock API on, scenario: ${scenario}`)
  document.addEventListener('visibilitychange', reactivate)
  window.setInterval(reactivate, REACTIVATE_INTERVAL_MS)
}
