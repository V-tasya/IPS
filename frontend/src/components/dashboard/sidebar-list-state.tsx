import type { ReactNode } from 'react'

import type { ErrorType } from '@/api/client'
import type { ErrorResponse } from '@/api/generated/model'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { apiErrorMessage } from '@/lib/api-error'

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
  error: ErrorType<ErrorResponse> | null
  errorTitle: string
  empty: string
  onRetry: () => void
  children: ReactNode
}) {
  if (!items) {
    return error ? (
      <Alert variant="destructive">
        <AlertTitle>{errorTitle}</AlertTitle>
        <AlertDescription>{apiErrorMessage(error)}</AlertDescription>
        <AlertAction>
          <Button type="button" variant="outline" size="xs" onClick={onRetry}>
            Retry
          </Button>
        </AlertAction>
      </Alert>
    ) : (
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
