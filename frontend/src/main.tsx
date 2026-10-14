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
  if (!env.apiMocks) {
    return
  }

  const { startMockWorker } = await import('@/mocks/browser')
  await startMockWorker()
}

void startMocks().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </StrictMode>
  )
  return undefined
})
