import { NameWithDetail } from '@/components/dashboard/name-with-detail'
import { formatDbm } from '@/lib/format'
import { rssiFill } from '@/lib/heatmap/heatmap'
import type { HeatmapInspectRow } from '@/lib/heatmap/heatmap-inspect'
import { mapColorHex } from '@/lib/map/map-colors'
import { cn } from '@/lib/utils'
import { useSettingsStore } from '@/stores/ui/settings-store'

export function HeatmapInspectList({
  rows,
  detailed,
  inverted
}: {
  rows: HeatmapInspectRow[]
  // Every network is listed, so the chosen one stands out.
  detailed: boolean
  // Colors a strong signal as the bad end of the scale.
  inverted: boolean
}) {
  const { lowColor, highColor, intensity } = useSettingsStore((state) => state.heatmap)
  const low = mapColorHex(inverted ? highColor : lowColor)
  const high = mapColorHex(inverted ? lowColor : highColor)

  return (
    <ul className="space-y-0.5 whitespace-nowrap">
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
            {row.rssi === null ? (
              <span className="font-sans text-muted-foreground">No data</span>
            ) : (
              <>
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ backgroundColor: rssiFill(row.rssi, low, high, intensity) }}
                />
                {formatDbm(row.rssi)}
              </>
            )}
          </span>
        </li>
      ))}
    </ul>
  )
}
