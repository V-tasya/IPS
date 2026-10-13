import type { ReactNode } from 'react'

import { SIDEBAR_SCROLL_AREA } from '@/components/dashboard/layout/sidebar-scroll'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

type MobileSidebarSheetProps = {
  side: 'left' | 'right'
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
}

export function MobileSidebarSheet({
  side,
  open,
  onOpenChange,
  title,
  description,
  children
}: MobileSidebarSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={side} className="flex w-[min(100%,20rem)] flex-col gap-0 p-0">
        <SheetHeader className="border-b px-4 py-3 text-left">
          <SheetTitle>{title}</SheetTitle>
          {description ? <SheetDescription>{description}</SheetDescription> : null}
        </SheetHeader>
        <ScrollArea className={cn('min-h-0 flex-1', SIDEBAR_SCROLL_AREA)}>{children}</ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
