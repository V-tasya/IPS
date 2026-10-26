import { RadioTower } from 'lucide-react'

import { HeatmapLegend } from '@/components/dashboard/heatmap/heatmap-legend'
import { SidebarSection } from '@/components/dashboard/sidebar/sidebar-section'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useWifiNetworks } from '@/hooks/api/use-wifi-networks'
import { useChannelHeatmap } from '@/hooks/map/use-wifi-heatmap'
import { formatDbm } from '@/lib/format'
import { RSSI_MAX_DBM, RSSI_MIN_DBM, rssiFill } from '@/lib/heatmap/heatmap'
import { mapColorHex } from '@/lib/map/map-colors'
import { clamp } from '@/lib/math'
import { cn } from '@/lib/utils'
import { WIFI_CHANNELS, type ChannelSummary } from '@/lib/wifi/channels'
import { useSettingsStore } from '@/stores/ui/settings-store'

const MIN_BAR_PERCENT = 3

function networkCountLabel(count: number) {
  return count === 1 ? '1 network' : `${count} networks`
}

function barPercent(averageDbm: number) {
  const share = (averageDbm - RSSI_MIN_DBM) / (RSSI_MAX_DBM - RSSI_MIN_DBM)
  return clamp(share * 100, MIN_BAR_PERCENT, 100)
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
        <span className="w-4 text-right font-mono tabular-nums">{summary.channel}</span>
        <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
          <span
            className="block h-full rounded-full"
            style={{ width: `${barPercent(summary.averageDbm)}%`, backgroundColor: fill }}
          />
        </span>
        <span className="w-14 text-right font-mono font-normal text-muted-foreground tabular-nums">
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
  const { lowColor, highColor, intensity } = useSettingsStore((state) => state.heatmap)
  const clear = mapColorHex(highColor)
  const busy = mapColorHex(lowColor)
  const networks = useWifiNetworks().data
  const { channel, setChannel, ranking } = useChannelHeatmap(true)

  return (
    <SidebarSection
      id="channelHeatmap"
      title="Channel heatmap"
      icon={RadioTower}
      defaultOpen={false}
    >
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="heatmap-channel" className="font-normal">
            Channel
          </Label>
          <Select value={String(channel)} onValueChange={(value) => setChannel(Number(value))}>
            <SelectTrigger
              id="heatmap-channel"
              size="sm"
              className="w-full *:data-[slot=select-value]:flex-1"
            >
              <SelectValue className="min-w-0" />
            </SelectTrigger>
            <SelectContent>
              {WIFI_CHANNELS.map((item) => {
                const count = networks?.filter((network) => network.channel === item).length ?? 0
                return (
                  <SelectItem key={item} value={String(item)} className="*:[span]:last:flex-1">
                    <span className="flex w-full items-baseline justify-between gap-4">
                      <span className="font-mono">{item}</span>
                      <span className="text-xs text-muted-foreground">
                        {count > 0 ? networkCountLabel(count) : 'No networks'}
                      </span>
                    </span>
                  </SelectItem>
                )
              })}
            </SelectContent>
          </Select>
        </div>
        <HeatmapLegend variant="interference" />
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
