import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

import { queryClient, router } from './router.tsx'

import './index.css'
import './stores/ui/theme-store'

async function startMocks() {
  if (import.meta.env.VITE_API_MOCKS !== 'true') {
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
