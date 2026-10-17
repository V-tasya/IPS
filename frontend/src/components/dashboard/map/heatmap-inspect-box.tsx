import { NameWithDetail } from '@/components/dashboard/name-with-detail'
import { formatDbm } from '@/lib/format'
import { rssiFill } from '@/lib/heatmap/heatmap'
import type { HeatmapInspectRow } from '@/lib/heatmap/heatmap-inspect'
import { mapColorHex } from '@/lib/map/map-colors'
import { cn } from '@/lib/utils'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function HeatmapInspectBox({
  left,
  top,
  rows,
  detailed,
  inverted,
  align = 'cursor'
}: {
  left: number
  top: number
  rows: HeatmapInspectRow[]
  // Every network is listed, so the chosen one stands out.
  detailed: boolean
  // Colors a strong signal as the bad end of the scale.
  inverted: boolean
  align?: 'cursor' | 'left'
}) {
  const { lowColor, highColor, intensity } = useSettingsStore((state) => state.heatmap)
  const low = mapColorHex(inverted ? highColor : lowColor)
  const high = mapColorHex(inverted ? lowColor : highColor)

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
          <NameWithDetail name={row.name} detail={row.detail} />
          <span className="flex items-center gap-1.5 font-mono tabular-nums">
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
