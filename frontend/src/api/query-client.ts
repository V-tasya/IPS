import { QueryClient } from '@tanstack/react-query'

import { isRetryable, type ApiError } from '@/api/error'

const MAX_RETRIES = 2

declare module '@tanstack/react-query' {
  interface Register {
    defaultError: ApiError
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5_000,
      retry: (failureCount, error) => failureCount < MAX_RETRIES && isRetryable(error),
      refetchOnWindowFocus: false
    },
    mutations: {
      retry: 0
    }
  }
})
