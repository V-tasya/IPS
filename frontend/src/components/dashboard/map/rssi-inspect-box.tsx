import { WifiNetworkName } from '@/components/dashboard/wifi/wifi-network-name'
import { resolveMarkerFill } from '@/lib/map/device-marker'
import { rssiFill } from '@/lib/map/heatmap'
import type { RssiInspectRow } from '@/lib/map/heatmap-inspect'
import { formatDbm } from '@/lib/map/heatmap-samples'
import { cn } from '@/lib/utils'
import { useDeviceMarkerStore } from '@/stores/ui/device-marker-store'

export function RssiInspectBox({
  left,
  top,
  rows,
  detailed,
  inverted,
  align = 'cursor'
}: {
  left: number
  top: number
  rows: RssiInspectRow[]
  // Every network is listed, so the chosen one stands out.
  detailed: boolean
  // Colors a strong signal as the bad end of the scale.
  inverted: boolean
  align?: 'cursor' | 'left'
}) {
  const lowColor = useDeviceMarkerStore((state) => state.heatmapLowColor)
  const highColor = useDeviceMarkerStore((state) => state.heatmapHighColor)
  const low = resolveMarkerFill(inverted ? highColor : lowColor)
  const high = resolveMarkerFill(inverted ? lowColor : highColor)
  const intensity = useDeviceMarkerStore((state) => state.heatmapIntensity)

  return (
    <ul
      className={cn(
        'pointer-events-none absolute z-20 space-y-0.5 rounded-md border bg-popover px-2 py-1 text-xs whitespace-nowrap text-popover-foreground shadow-md',
        align === 'left' && '-translate-x-full -translate-y-1/2'
      )}
      style={{ left, top }}
    >
      {rows.map((row) => (
        <li
          key={row.id}
          className={cn(
            'flex items-center justify-between gap-4',
            detailed && (row.selected ? 'font-semibold' : 'text-muted-foreground')
          )}
        >
          <WifiNetworkName name={row.name} detail={row.detail} />
          <span className="flex items-center gap-1.5 tabular-nums">
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: rssiFill(row.rssi, low, high, intensity) }}
            />
            {formatDbm(row.rssi)}
          </span>
        </li>
      ))}
    </ul>
  )
}
