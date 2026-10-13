import { setupWorker } from 'msw/browser'

import { handlers } from '@/mocks/handlers'

const REACTIVATE_INTERVAL_MS = 5_000

const worker = setupWorker(...handlers)

// The browser stops an idle service worker, for example when the tab stays in the background
// for a few minutes. The restarted worker has forgotten this tab and passes its requests to
// the backend, so the tab keeps registering itself.
function reactivate() {
  navigator.serviceWorker.controller?.postMessage('MOCK_ACTIVATE')
}

export async function startMockWorker() {
  await worker.start({ onUnhandledFrame: 'bypass' })
  document.addEventListener('visibilitychange', reactivate)
  window.setInterval(reactivate, REACTIVATE_INTERVAL_MS)
}
