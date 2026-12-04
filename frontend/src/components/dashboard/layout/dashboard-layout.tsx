import { useState } from 'react'
import type { LayoutChangedMeta } from 'react-resizable-panels'

import { DeviceList } from '@/components/dashboard/devices/device-list'
import { FloorPlanNameDialog } from '@/components/dashboard/floor-plan/floor-plan-name-dialog'
import { FloorPlanSource } from '@/components/dashboard/floor-plan/floor-plan-source'
import { ChannelHeatmap } from '@/components/dashboard/heatmap/channel-heatmap'
import { NetworkHeatmap } from '@/components/dashboard/heatmap/network-heatmap'
import { DashboardSidebar } from '@/components/dashboard/layout/dashboard-sidebar'
import { MobileSidebarSheet } from '@/components/dashboard/layout/mobile-sidebar-sheet'
import { SidebarToggleButton } from '@/components/dashboard/layout/sidebar-toggle-button'
import { FloorPlanViewer } from '@/components/dashboard/map/floor-plan-viewer'
import { MapLayers } from '@/components/dashboard/sidebar/map-layers'
import { WifiNetworkList } from '@/components/dashboard/wifi/wifi-network-list'
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/components/ui/resizable'
import { useRestoreFloorPlan } from '@/hooks/map/use-floor-plan'
import {
  SIDEBAR_DEFAULT_SIZE,
  SIDEBAR_MAX_SIZE,
  useCollapsibleSidebar
} from '@/hooks/ui/use-collapsible-sidebar'
import { useMediaQuery } from '@/hooks/ui/use-media-query'
import { useWifiScanEvents } from '@/hooks/ws/use-wifi-scan-events'
import { DESKTOP_MEDIA_QUERY } from '@/lib/breakpoints'
import { cn } from '@/lib/utils'
import { useScanDeleteStore } from '@/stores/ui/scan-delete-store'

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
  const pickingScans = useScanDeleteStore((state) => state.mapId !== null)
  const [wasPickingScans, setWasPickingScans] = useState(pickingScans)

  // The sheet would cover the map where the scans to delete are picked.
  if (pickingScans !== wasPickingScans) {
    setWasPickingScans(pickingScans)
    if (pickingScans) {
      setRightOpen(false)
    }
  }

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
        title="Map"
        description="Floor plan, scale and layers"
      >
        <LeftSidebarContent />
      </MobileSidebarSheet>
      <MobileSidebarSheet
        side="right"
        open={rightOpen}
        onOpenChange={setRightOpen}
        title="Networks and devices"
        description="Heatmaps, Wi-Fi networks and device status"
      >
        <RightSidebarContent />
      </MobileSidebarSheet>
    </>
  )
}

export function DashboardLayout() {
  const isDesktop = useMediaQuery(DESKTOP_MEDIA_QUERY)
  useRestoreFloorPlan()
  // Here and not in the sidebar: on a phone the sidebar unmounts when its sheet closes.
  useWifiScanEvents()

  return (
    <>
      {isDesktop ? <DesktopDashboard /> : <MobileDashboard />}
      <FloorPlanNameDialog />
    </>
  )
}
