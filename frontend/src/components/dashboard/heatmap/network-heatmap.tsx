import { Signal } from 'lucide-react'

import { LabeledSwitch } from '@/components/common/labeled-switch'
import { HeatmapLegend } from '@/components/dashboard/heatmap/heatmap-legend'
import { NameWithDetail } from '@/components/dashboard/name-with-detail'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useActiveMap } from '@/hooks/api/use-maps'
import { useHeatmapNetworks } from '@/hooks/map/use-wifi-heatmap'
import { useMediaQuery } from '@/hooks/ui/use-media-query'
import { PHONE_MEDIA_QUERY } from '@/lib/breakpoints'
import { useHeatmapStore } from '@/stores/ui/heatmap-store'
import { useScanDeleteStore } from '@/stores/ui/scan-delete-store'

export function NetworkHeatmap() {
  // A phone has no cursor to show values under.
  const phone = useMediaQuery(PHONE_MEDIA_QUERY)
  const showCursorValue = useHeatmapStore((state) => state.showCursorValue) && !phone
  const showScanPoints = useHeatmapStore((state) => state.showScanPoints)
  const showAllNetworks = useHeatmapStore((state) => state.showAllNetworks)
  const setShowCursorValue = useHeatmapStore((state) => state.setShowCursorValue)
  const setShowScanPoints = useHeatmapStore((state) => state.setShowScanPoints)
  const setShowAllNetworks = useHeatmapStore((state) => state.setShowAllNetworks)
  const { options, selectedId, mergeSsid, setNetworkId, setMergeSsid } = useHeatmapNetworks()
  const { map } = useActiveMap()
  const startDeleting = useScanDeleteStore((state) => state.start)

  return (
    <SidebarSection id="networkHeatmap" title="Network heatmap" icon={Signal}>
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
                  <NameWithDetail name={option.name} detail={option.detail} />
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <HeatmapLegend variant="signal" />
        <LabeledSwitch
          size="sm"
          id="heatmap-merge-ssid"
          label="Merge same SSID"
          ariaLabel="Merge access points with the same SSID"
          checked={mergeSsid}
          onChange={setMergeSsid}
        />
        {phone ? null : (
          <LabeledSwitch
            size="sm"
            id="heatmap-cursor-value"
            label="Cursor value"
            ariaLabel="Toggle cursor value"
            checked={showCursorValue}
            onChange={setShowCursorValue}
          />
        )}
        <LabeledSwitch
          size="sm"
          id="heatmap-scanned-points"
          label="Scanned points"
          ariaLabel="Toggle scanned points"
          checked={showScanPoints}
          action={
            map ? (
              <button
                type="button"
                className="cursor-pointer text-xs text-destructive underline-offset-2 outline-none hover:underline focus-visible:underline"
                onClick={() => {
                  setShowScanPoints(true)
                  startDeleting(map.id)
                }}
              >
                Delete
              </button>
            ) : null
          }
          onChange={setShowScanPoints}
        />
        <LabeledSwitch
          size="sm"
          id="heatmap-all-networks"
          label="All networks in values"
          ariaLabel="Show every network in cursor and scanned point values"
          checked={showAllNetworks}
          disabled={!showCursorValue && !showScanPoints}
          onChange={setShowAllNetworks}
        />
      </div>
    </SidebarSection>
  )
}
