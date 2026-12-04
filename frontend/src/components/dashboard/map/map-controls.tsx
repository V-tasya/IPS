import { Focus, ImageDown, Minus, Plus } from 'lucide-react'
import type { ReactNode } from 'react'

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

type MapControlsProps = {
  onZoomIn: () => void
  onZoomOut: () => void
  onFit: () => void
  // Shown when there is something to export.
  onExport?: () => void
  offsetRight?: number
}

function ControlButton({
  label,
  onClick,
  children
}: {
  label: string
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="icon"
          className={MAP_OVERLAY_BUTTON}
          onClick={onClick}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left" sideOffset={8}>
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

export function MapControls({
  onZoomIn,
  onZoomOut,
  onFit,
  onExport,
  offsetRight = 0
}: MapControlsProps) {
  return (
    <TooltipProvider delayDuration={TOOLTIP_DELAY_MS}>
      <div
        className={cn('absolute bottom-3 z-10 flex flex-col gap-1 sm:bottom-4')}
        style={{ right: 12 + offsetRight }}
      >
        {onExport ? (
          <ControlButton label="Export PNG" onClick={onExport}>
            <ImageDown />
          </ControlButton>
        ) : null}
        <ControlButton label="Zoom in" onClick={onZoomIn}>
          <Plus />
        </ControlButton>
        <ControlButton label="Zoom out" onClick={onZoomOut}>
          <Minus />
        </ControlButton>
        <ControlButton label="Fit map" onClick={onFit}>
          <Focus />
        </ControlButton>
      </div>
    </TooltipProvider>
  )
}
