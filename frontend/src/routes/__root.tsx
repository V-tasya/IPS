import type { QueryClient } from '@tanstack/react-query'
import { Outlet, createRootRouteWithContext } from '@tanstack/react-router'

import { NotFound } from '@/components/errors/not-found'
import { RouteError } from '@/components/errors/route-error'

export const Route = createRootRouteWithContext<{
  queryClient: QueryClient
}>()({
  component: Outlet,
  notFoundComponent: NotFound,
  errorComponent: RouteError
})
