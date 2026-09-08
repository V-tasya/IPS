import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from 'lucide-react'
import { useState } from 'react'
import type { LayoutChangedMeta } from 'react-resizable-panels'

import { DeviceList } from '@/components/dashboard/device-list'
import { FloorPlanViewer } from '@/components/dashboard/floor-plan-viewer'
import { DashboardSidebar } from '@/components/dashboard/layout/dashboard-sidebar'
import { MobileSidebarSheet } from '@/components/dashboard/layout/mobile-sidebar-sheet'
import { MapLayers } from '@/components/dashboard/map-layers'
import { RssiLegend } from '@/components/dashboard/rssi-legend'
import { Button } from '@/components/ui/button'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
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
    <Button
      type="button"
      variant="outline"
      size="icon"
      className={cn(
        'absolute top-3 z-10 shadow-sm sm:top-4',
        isLeft ? 'left-3 sm:left-4' : 'right-3 sm:right-4'
      )}
      onClick={open ? onClose : onOpen}
      aria-label={label}
      aria-expanded={open}
    >
      <Icon />
    </Button>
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
    <ResizablePanelGroup
      orientation="horizontal"
      className="min-h-0 flex-1"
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
        className="overflow-hidden"
      >
        <DashboardSidebar side="left" contentWidth={leftSidebar.contentWidth}>
          <MapLayers />
        </DashboardSidebar>
      </ResizablePanel>
      <ResizableHandle className={cn(leftSidebar.collapsed && 'hidden')} />
      <ResizablePanel id="main" minSize={30} className="relative h-full min-w-0">
        <FloorPlanViewer />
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
      <ResizableHandle className={cn(rightSidebar.collapsed && 'hidden')} />
      <ResizablePanel
        id="right-sidebar"
        panelRef={rightSidebar.panelRef}
        defaultSize={SIDEBAR_DEFAULT_SIZE}
        minSize={0}
        maxSize={SIDEBAR_MAX_SIZE}
        groupResizeBehavior="preserve-pixel-size"
        onResize={rightSidebar.onResize}
        className="overflow-hidden"
      >
        <DashboardSidebar side="right" contentWidth={rightSidebar.contentWidth}>
          <RssiLegend />
          <DeviceList />
        </DashboardSidebar>
      </ResizablePanel>
    </ResizablePanelGroup>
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
        <MapLayers />
      </MobileSidebarSheet>
      <MobileSidebarSheet
        side="right"
        open={rightOpen}
        onOpenChange={setRightOpen}
        title="Devices"
        description="RSSI legend and device status"
      >
        <RssiLegend />
        <DeviceList />
      </MobileSidebarSheet>
    </>
  )
}

export function DashboardLayout() {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)

  return isDesktop ? <DesktopDashboard /> : <MobileDashboard />
}
