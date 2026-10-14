import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'

import { MAP_OVERLAY_BUTTON } from '@/components/dashboard/map/map-overlay-styles'
import { Button } from '@/components/ui/button'
import {
  TOOLTIP_DELAY_MS,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

export function SidebarToggleButton({
  open,
  side,
  onOpen,
  onClose
}: {
  open: boolean
  side: 'left' | 'right'
  onOpen: () => void
  onClose: () => void
}) {
  const isLeft = side === 'left'
  const Icon = open
    ? isLeft
      ? PanelLeftClose
      : PanelRightClose
    : isLeft
      ? PanelLeftOpen
      : PanelRightOpen
  const label = open ? 'Close sidebar' : 'Open sidebar'

  return (
    <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            className={cn(
              'pointer-events-auto absolute top-3 z-10 sm:top-4',
              MAP_OVERLAY_BUTTON,
              isLeft ? 'left-3 sm:left-4' : 'right-3 sm:right-4'
            )}
            onClick={open ? onClose : onOpen}
            aria-label={label}
            aria-expanded={open}
          >
            <Icon />
          </Button>
        </TooltipTrigger>
        <TooltipContent side={isLeft ? 'right' : 'left'} sideOffset={8}>
          {label}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
