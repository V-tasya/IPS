import type { ReactNode } from 'react'

import { errorMessage, type ApiError } from '@/api/error'
import { Skeleton } from '@/components/ui/skeleton'

const SKELETON_ROWS = 3

export function SidebarListState({
  items,
  error,
  errorTitle,
  empty,
  onRetry,
  children
}: {
  items: readonly unknown[] | undefined
  // Shown once the query gave up, after its retries.
  error: ApiError | null
  errorTitle: string
  empty: string
  onRetry: () => void
  children: ReactNode
}) {
  // One line like the empty state. The reason is in the tooltip, the line only says what is missing.
  if (!items && error) {
    return (
      <p className="py-1 text-xs text-muted-foreground" title={errorMessage(error)}>
        {errorTitle}.{' '}
        <button
          type="button"
          className="cursor-pointer text-foreground underline-offset-2 outline-none hover:underline focus-visible:underline"
          onClick={onRetry}
        >
          Retry
        </button>
      </p>
    )
  }

  if (!items) {
    return (
      <div aria-busy className="space-y-2">
        <span className="sr-only">Loading</span>
        {Array.from({ length: SKELETON_ROWS }, (_, index) => (
          <Skeleton key={index} className="h-9 w-full" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return <p className="py-1 text-xs text-muted-foreground">{empty}</p>
  }

  return children
}
