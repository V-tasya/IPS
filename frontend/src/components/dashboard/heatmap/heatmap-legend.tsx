import { formatDbm } from '@/lib/format'
import { RSSI_MAX_DBM, RSSI_MIN_DBM, rssiLegendGradient } from '@/lib/heatmap/heatmap'
import { mapColorHex } from '@/lib/map/map-colors'
import { useSettingsStore } from '@/stores/ui/settings-store'

const STRONG = formatDbm(RSSI_MAX_DBM)
const WEAK = formatDbm(RSSI_MIN_DBM)

// Interference is the reverse of coverage: a strong signal is the bad end of the scale, and the
// bar starts from the good end either way.
const VARIANTS = {
  signal: { left: { label: 'Strong', value: STRONG }, right: { label: 'Weak', value: WEAK } },
  interference: { left: { label: 'Clear', value: WEAK }, right: { label: 'Busy', value: STRONG } }
} as const

export function HeatmapLegend({ variant }: { variant: keyof typeof VARIANTS }) {
  const { lowColor, highColor, intensity } = useSettingsStore((state) => state.heatmap)
  const low = mapColorHex(lowColor)
  const high = mapColorHex(highColor)
  const { left, right } = VARIANTS[variant]

  return (
    <>
      <div
        aria-hidden
        className="h-3 w-full rounded-full"
        style={{
          backgroundImage:
            variant === 'signal'
              ? rssiLegendGradient(low, high, intensity)
              : rssiLegendGradient(high, low, intensity, 'to left')
        }}
      />
      <div className="flex items-start justify-between gap-4 text-xs">
        <div>
          <p className="font-medium">{left.label}</p>
          <p className="font-mono text-muted-foreground tabular-nums">{left.value}</p>
        </div>
        <div className="text-right">
          <p className="font-medium">{right.label}</p>
          <p className="font-mono text-muted-foreground tabular-nums">{right.value}</p>
        </div>
      </div>
    </>
  )
}
