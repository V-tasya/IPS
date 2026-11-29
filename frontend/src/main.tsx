import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { queryClient } from '@/api/query-client'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { env } from '@/env'
import { applyTheme } from '@/lib/theme'
import { router } from '@/router'
import { useSettingsStore } from '@/stores/ui/settings-store'

import '@/index.css'

// The stored settings are read as the store is created, so the theme is set before React mounts.
applyTheme(useSettingsStore.getState().theme)

async function startMocks() {
  // Only the dev server has mocks, so a production bundle leaves them out.
  if (!import.meta.env.DEV || !env.apiMocks) {
    return
  }

  const { startMockWorker } = await import('@/mocks/browser')
  await startMockWorker()
}

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster position="bottom-left" richColors />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  )
}

// Without the mocks the app still starts, against the real API.
void startMocks()
  .catch((error: unknown) => {
    console.error('Could not start the API mocks', error)
  })
  .finally(render)
