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
import { useChannelHeatmap } from '@/hooks/data/use-wifi-heatmap'
import { useWifiNetworks } from '@/hooks/data/use-wifi-networks'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { RSSI_MAX_DBM, RSSI_MIN_DBM, rssiFill, rssiLegendGradient } from '@/lib/map/heatmap'
import { formatDbm } from '@/lib/map/heatmap-samples'
import { cn } from '@/lib/utils'
import { WIFI_CHANNELS, type ChannelSummary } from '@/lib/wifi-channels'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'

const MIN_BAR_PERCENT = 3

function networkCountLabel(count: number) {
  return count === 1 ? '1 network' : `${count} networks`
}

function barPercent(averageDbm: number) {
  const share = (averageDbm - RSSI_MIN_DBM) / (RSSI_MAX_DBM - RSSI_MIN_DBM)
  return Math.max(MIN_BAR_PERCENT, Math.min(100, share * 100))
}

function ChannelRankingRow({
  summary,
  selected,
  fill,
  onSelect
}: {
  summary: ChannelSummary
  selected: boolean
  fill: string
  onSelect: () => void
}) {
  return (
    <li>
      <button
        type="button"
        aria-pressed={selected}
        className={cn(
          'flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none hover:bg-muted/60 focus-visible:bg-muted/60',
          selected && 'bg-muted font-semibold'
        )}
        onClick={onSelect}
      >
        <span className="w-4 text-right tabular-nums">{summary.channel}</span>
        <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
          <span
            className="block h-full rounded-full"
            style={{ width: `${barPercent(summary.averageDbm)}%`, backgroundColor: fill }}
          />
        </span>
        <span className="w-14 text-right font-normal text-muted-foreground tabular-nums">
          {formatDbm(summary.averageDbm)}
        </span>
        <span className="w-7 text-left font-medium text-emerald-600 dark:text-emerald-400">
          {summary.best ? 'Best' : null}
        </span>
      </button>
    </li>
  )
}

export function ChannelHeatmap() {
  // Interference is the reverse of coverage: a strong signal is the bad end of the scale.
  const clear = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapHighColor))
  const busy = resolveMarkerFill(useDeviceMarkerStore((state) => state.heatmapLowColor))
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)
  const networks = useWifiNetworks().data
  const { channel, setChannel, ranking } = useChannelHeatmap(true)

  return (
    <SidebarSection title="Channel heatmap" defaultOpen={false}>
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="heatmap-channel" className="font-normal">
            Channel
          </Label>
          <Select value={String(channel)} onValueChange={(value) => setChannel(Number(value))}>
            <SelectTrigger id="heatmap-channel" size="sm" className="w-full">
              <SelectValue className="min-w-0" />
            </SelectTrigger>
            <SelectContent>
              {WIFI_CHANNELS.map((item) => {
                const count = networks?.filter((network) => network.channel === item).length ?? 0
                return (
                  <SelectItem key={item} value={String(item)}>
                    <WifiNetworkName
                      name={String(item)}
                      detail={count > 0 ? networkCountLabel(count) : null}
                    />
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>
        <div
          aria-hidden
          className="h-3 w-full rounded-full"
          style={{ backgroundImage: rssiLegendGradient(clear, busy, intensity, 'to left') }}
        />
        <div className="flex items-start justify-between gap-4 text-xs">
          <div>
            <p className="font-medium">Clear</p>
            <p className="text-muted-foreground">-90 dBm</p>
          </div>
          <div className="text-right">
            <p className="font-medium">Busy</p>
            <p className="text-muted-foreground">-30 dBm</p>
          </div>
        </div>
        <div className="space-y-1.5">
          <p className="text-sm">Average interference</p>
          {ranking.length === 0 ? (
            <p className="text-xs text-muted-foreground">No Wi-Fi scans on this map yet.</p>
          ) : (
            <ul className="-mx-2">
              {ranking.map((summary) => (
                <ChannelRankingRow
                  key={summary.channel}
                  summary={summary}
                  selected={summary.channel === channel}
                  fill={rssiFill(summary.averageDbm, clear, busy, intensity)}
                  onSelect={() => setChannel(summary.channel)}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </SidebarSection>
  )
}
