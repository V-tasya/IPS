import type { ReactNode } from 'react'

import { ScrollArea } from '@/components/ui/scroll-area'
import { cn } from '@/lib/utils'

type DashboardSidebarProps = {
  side?: 'left' | 'right'
  contentWidth: number
  children: ReactNode
}

export function DashboardSidebar({
  side = 'right',
  contentWidth,
  children
}: DashboardSidebarProps) {
  return (
    <aside
      className={cn(
        'flex h-full min-h-0 overflow-hidden bg-background',
        side === 'left' ? 'border-r' : 'border-l'
      )}
    >
      <div
        className={cn('flex h-full min-h-0 shrink-0 flex-col', side === 'right' && 'ml-auto')}
        style={{ width: contentWidth }}
      >
        <ScrollArea className="min-h-0 flex-1">{children}</ScrollArea>
      </div>
    </aside>
  )
}
