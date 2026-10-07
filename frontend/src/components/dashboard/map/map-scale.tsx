import { mapScaleBar } from '@/lib/map/map-scale'
import type { MapCalibration } from '@/stores/ui/map-calibration-store'

const CAP_PX = 8

export function MapScale({
  scale,
  calibration = null,
  offsetLeft = 0
}: {
  scale: number
  calibration?: MapCalibration | null
  offsetLeft?: number
}) {
  const bar = mapScaleBar(scale, calibration)
  const dpr = window.devicePixelRatio || 1
  const tick = Math.max(1, Math.round(dpr)) / dpr
  const width = Math.max(tick * 2, snap(bar.width, dpr))
  const cap = snap(CAP_PX, dpr)

  return (
    <div
      className="pointer-events-none absolute bottom-3 z-10 sm:bottom-4"
      style={{ left: snap(12 + offsetLeft, dpr) }}
    >
      <div
        className="rounded-lg border bg-background/90 px-2.5 py-1.5 text-foreground shadow-md backdrop-blur-sm dark:border-border"
        aria-label={`Map scale ${bar.label}`}
      >
        <div className="relative" style={{ width, height: cap }}>
          <span
            className="absolute bottom-0 left-0 bg-foreground"
            style={{ width: tick, height: cap }}
          />
          <span
            className="absolute bottom-0 bg-foreground"
            style={{ left: tick, width: width - tick * 2, height: tick }}
          />
          <span
            className="absolute bottom-0 bg-foreground"
            style={{ left: width - tick, width: tick, height: cap }}
          />
        </div>
        <p className="mt-1 text-center text-[11px] leading-none text-muted-foreground">
          {bar.label}
        </p>
      </div>
    </div>
  )
}

function snap(cssPx: number, dpr: number) {
  return Math.round(cssPx * dpr) / dpr
}
