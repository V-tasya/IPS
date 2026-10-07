import { SidebarSection } from '@/components/dashboard/sidebar-section'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { RSSI_MAX_DBM, RSSI_MIN_DBM, rssiFill } from '@/lib/map/heatmap'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'

function legendGradient(low: string, high: string, intensity: number) {
  const steps = 12
  const span = RSSI_MAX_DBM - RSSI_MIN_DBM
  const stops = Array.from({ length: steps + 1 }, (_, index) => {
    const rssi = RSSI_MAX_DBM - (index / steps) * span
    return rssiFill(rssi, low, high, intensity)
  })
  return `linear-gradient(to right, ${stops.join(', ')})`
}

export function RssiLegend() {
  const low = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapLowColor))
  const high = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapHighColor))
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)
  const showCursorRssi = useDeviceMarkerStore((state) => state.showCursorRssi)
  const showSampleDots = useDeviceMarkerStore((state) => state.showSampleDots)
  const setShowCursorRssi = useDeviceMarkerStore((state) => state.setShowCursorRssi)
  const setShowSampleDots = useDeviceMarkerStore((state) => state.setShowSampleDots)

  return (
    <SidebarSection title="Network heatmap">
      <div className="space-y-3">
        <div
          aria-hidden
          className="h-3 w-full rounded-full"
          style={{
            backgroundImage: legendGradient(low, high, intensity)
          }}
        />
        <div className="flex items-start justify-between gap-4 text-xs">
          <div>
            <p className="font-medium">Strong</p>
            <p className="text-muted-foreground">-30 dBm</p>
          </div>
          <div className="text-right">
            <p className="font-medium">Weak</p>
            <p className="text-muted-foreground">-90 dBm</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="heatmap-cursor-value" className="font-normal">
            Cursor value
          </Label>
          <Switch
            id="heatmap-cursor-value"
            size="sm"
            checked={showCursorRssi}
            onCheckedChange={(checked) => setShowCursorRssi(checked === true)}
            aria-label="Toggle cursor value"
          />
        </div>
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="heatmap-scanned-points" className="font-normal">
            Scanned points
          </Label>
          <Switch
            id="heatmap-scanned-points"
            size="sm"
            checked={showSampleDots}
            onCheckedChange={(checked) => setShowSampleDots(checked === true)}
            aria-label="Toggle scanned points"
          />
        </div>
      </div>
    </SidebarSection>
  )
}
