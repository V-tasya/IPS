import { createRouter } from '@tanstack/react-router'

import { NotFound } from '@/components/errors/not-found.tsx'
import { RouteError } from '@/components/errors/route-error.tsx'
import { queryClient } from '@/lib/query-client'

import { routeTree } from './routeTree.gen.ts'

export { queryClient } from '@/lib/query-client'

export const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreload: 'intent',
  defaultNotFoundComponent: NotFound,
  defaultErrorComponent: RouteError,
  scrollRestoration: true
})

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router
  }
}
