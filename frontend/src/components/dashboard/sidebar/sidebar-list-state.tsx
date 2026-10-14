import type { ReactNode } from 'react'

import { Skeleton } from '@/components/ui/skeleton'

const SKELETON_ROWS = 3

export function SidebarListState({
  items,
  empty,
  children
}: {
  items: readonly unknown[] | undefined
  empty: string
  children: ReactNode
}) {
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
