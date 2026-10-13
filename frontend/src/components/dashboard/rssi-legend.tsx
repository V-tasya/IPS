import { SidebarSection } from '@/components/dashboard/sidebar-section'
import { WifiNetworkName } from '@/components/dashboard/wifi/wifi-network-name'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { useHeatmapNetworks } from '@/hooks/data/use-wifi-heatmap'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { rssiLegendGradient } from '@/lib/map/heatmap'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'

export function RssiLegend() {
  const low = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapLowColor))
  const high = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapHighColor))
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)
  const showCursorRssi = useDeviceMarkerStore((state) => state.showCursorRssi)
  const showSampleDots = useDeviceMarkerStore((state) => state.showSampleDots)
  const setShowCursorRssi = useDeviceMarkerStore((state) => state.setShowCursorRssi)
  const setShowSampleDots = useDeviceMarkerStore((state) => state.setShowSampleDots)
  const { options, selectedId, mergeSsid, setNetworkId, setMergeSsid } = useHeatmapNetworks()
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const setShowAllNetworks = useHeatmapStore((state) => state.setShowAllNetworks)

  return (
    <SidebarSection title="Network heatmap">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="heatmap-network" className="font-normal">
            Network
          </Label>
          <Select
            value={selectedId ?? ''}
            onValueChange={setNetworkId}
            disabled={options.length === 0}
          >
            <SelectTrigger id="heatmap-network" size="sm" className="w-full">
              <SelectValue className="min-w-0" placeholder="No networks" />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.network.id} value={option.network.id}>
                  <WifiNetworkName name={option.name} detail={option.detail} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div
          aria-hidden
          className="h-3 w-full rounded-full"
          style={{
            backgroundImage: rssiLegendGradient(low, high, intensity)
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
          <Label htmlFor="heatmap-merge-ssid" className="font-normal">
            Merge same SSID
          </Label>
          <Switch
            id="heatmap-merge-ssid"
            size="sm"
            checked={mergeSsid}
            onCheckedChange={(checked) => setMergeSsid(checked === true)}
            aria-label="Merge access points with the same SSID"
          />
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
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="heatmap-all-networks" className="font-normal">
            All networks in values
          </Label>
          <Switch
            id="heatmap-all-networks"
            size="sm"
            checked={showAllNetworks}
            disabled={!showCursorRssi && !showSampleDots}
            onCheckedChange={(checked) => setShowAllNetworks(checked === true)}
            aria-label="Show every network in cursor and scanned point values"
          />
        </div>
      </div>
    </SidebarSection>
  )
}
