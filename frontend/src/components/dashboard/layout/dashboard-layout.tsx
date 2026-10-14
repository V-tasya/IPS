import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useState } from 'react'
import type { LayoutChangedMeta } from 'react-resizable-panels'

import { DeviceList } from '@/components/dashboard/devices/device-list'
import { FloorPlanNameDialog } from '@/components/dashboard/floor-plan/floor-plan-name-dialog'
import { FloorPlanSource } from '@/components/dashboard/floor-plan/floor-plan-source'
import { ChannelHeatmap } from '@/components/dashboard/heatmap/channel-heatmap'
import { NetworkHeatmap } from '@/components/dashboard/heatmap/network-heatmap'
import { DashboardSidebar } from '@/components/dashboard/layout/dashboard-sidebar'
import { MobileSidebarSheet } from '@/components/dashboard/layout/mobile-sidebar-sheet'
import { FloorPlanViewer } from '@/components/dashboard/map/floor-plan-viewer'
import { MAP_OVERLAY_BUTTON } from '@/components/dashboard/map/map-overlay-styles'
import { MapLayers } from '@/components/dashboard/sidebar/map-layers'
import { WifiNetworkList } from '@/components/dashboard/wifi/wifi-network-list'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import {
  TOOLTIP_DELAY_MS,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip'
import { useRestoreFloorPlan } from '@/hooks/map/use-floor-plan'
import {
  SIDEBAR_DEFAULT_SIZE,
  SIDEBAR_MAX_SIZE,
  useCollapsibleSidebar
} from '@/hooks/ui/use-collapsible-sidebar'
import { useMediaQuery } from '@/hooks/ui/use-media-query'
import { cn } from '@/lib/utils'

// Below lg: sidebars become overlay sheets; at lg+: resizable panels.
const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)'

function SidebarToggleButton({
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
  const label = open
    ? isLeft
      ? 'Hide layers panel'
      : 'Hide devices panel'
    : isLeft
      ? 'Show layers panel'
      : 'Show devices panel'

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

function LeftSidebarContent() {
  return (
    <>
      <FloorPlanSource />
      <MapLayers />
    </>
  )
}

function RightSidebarContent() {
  return (
    <>
      <NetworkHeatmap />
      <ChannelHeatmap />
      <WifiNetworkList />
      <DeviceList />
    </>
  )
}

function DesktopDashboard() {
  const leftSidebar = useCollapsibleSidebar()
  const rightSidebar = useCollapsibleSidebar()

  // Apply min-width / hidden magnets after the user finishes a drag resize.
  const onLayoutChanged = (_layout: unknown, meta: LayoutChangedMeta) => {
    if (!meta.isUserInteraction) return
    leftSidebar.applyMagnet()
    rightSidebar.applyMagnet()
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0">
        <FloorPlanViewer
          controlsOffsetRight={rightSidebar.size}
          controlsOffsetLeft={leftSidebar.size}
        />
      </div>
      <ResizablePanelGroup
        orientation="horizontal"
        className="pointer-events-none absolute inset-0"
        disabled={leftSidebar.resizeLocked || rightSidebar.resizeLocked}
        onLayoutChanged={onLayoutChanged}
      >
        <ResizablePanel
          id="left-sidebar"
          panelRef={leftSidebar.panelRef}
          defaultSize={SIDEBAR_DEFAULT_SIZE}
          minSize={0}
          maxSize={SIDEBAR_MAX_SIZE}
          groupResizeBehavior="preserve-pixel-size"
          onResize={leftSidebar.onResize}
          className="pointer-events-auto overflow-hidden bg-background"
        >
          <DashboardSidebar side="left" contentWidth={leftSidebar.contentWidth}>
            <LeftSidebarContent />
          </DashboardSidebar>
        </ResizablePanel>
        <ResizableHandle className={cn('pointer-events-auto', leftSidebar.collapsed && 'hidden')} />
        <ResizablePanel id="main" minSize={30} className="relative h-full min-w-0 bg-transparent">
          <SidebarToggleButton
            open={!leftSidebar.collapsed}
            side="left"
            onOpen={leftSidebar.show}
            onClose={leftSidebar.hide}
          />
          <SidebarToggleButton
            open={!rightSidebar.collapsed}
            side="right"
            onOpen={rightSidebar.show}
            onClose={rightSidebar.hide}
          />
        </ResizablePanel>
        <ResizableHandle
          className={cn('pointer-events-auto', rightSidebar.collapsed && 'hidden')}
        />
        <ResizablePanel
          id="right-sidebar"
          panelRef={rightSidebar.panelRef}
          defaultSize={SIDEBAR_DEFAULT_SIZE}
          minSize={0}
          maxSize={SIDEBAR_MAX_SIZE}
          groupResizeBehavior="preserve-pixel-size"
          onResize={rightSidebar.onResize}
          className="pointer-events-auto overflow-hidden bg-background"
        >
          <DashboardSidebar side="right" contentWidth={rightSidebar.contentWidth}>
            <RightSidebarContent />
          </DashboardSidebar>
        </ResizablePanel>
      </ResizablePanelGroup>
    </div>
  )
}

function MobileDashboard() {
  const [leftOpen, setLeftOpen] = useState(false)
  const [rightOpen, setRightOpen] = useState(false)

  return (
    <>
      <div className="relative min-h-0 flex-1">
        <FloorPlanViewer />
        <SidebarToggleButton
          open={leftOpen}
          side="left"
          onOpen={() => setLeftOpen(true)}
          onClose={() => setLeftOpen(false)}
        />
        <SidebarToggleButton
          open={rightOpen}
          side="right"
          onOpen={() => setRightOpen(true)}
          onClose={() => setRightOpen(false)}
        />
      </div>
      <MobileSidebarSheet
        side="left"
        open={leftOpen}
        onOpenChange={setLeftOpen}
        title="Layers"
        description="Toggle map overlays"
      >
        <LeftSidebarContent />
      </MobileSidebarSheet>
      <MobileSidebarSheet
        side="right"
        open={rightOpen}
        onOpenChange={setRightOpen}
        title="Devices"
        description="Wi-Fi networks and device status"
      >
        <RightSidebarContent />
      </MobileSidebarSheet>
    </>
  )
}

export function DashboardLayout() {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  useRestoreFloorPlan()

  return (
    <>
      {isDesktop ? <DesktopDashboard /> : <MobileDashboard />}
      <FloorPlanNameDialog />
    </>
  )
}
