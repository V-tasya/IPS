import { MAP_OVERLAY_SURFACE } from '@/components/dashboard/map/map-overlay'
import { mapScaleBar } from '@/lib/map/map-scale'
import { cn } from '@/lib/utils'
import type { MapCalibration } from '@/stores/ui/map-calibration-store'

const CAP_PX = 8

export type MapScaleStatus = 'unset' | 'picking' | 'ready' | 'set'

const STATUS_HINTS: Partial<Record<MapScaleStatus, string>> = {
  picking: 'Click two points on the map',
  ready: 'Enter the length in the Floor plan panel'
}

export function MapScale({
  scale,
  status,
  onSetScale,
  calibration = null,
  offsetLeft = 0
}: {
  scale: number
  status: MapScaleStatus
  onSetScale: () => void
  calibration?: MapCalibration | null
  offsetLeft?: number
}) {
  const bar = mapScaleBar(scale, calibration)
  const dpr = window.devicePixelRatio || 1
  const tick = Math.max(1, Math.round(dpr)) / dpr
  const width = Math.max(tick * 2, snap(bar.width, dpr))
  const cap = snap(CAP_PX, dpr)
  const hint = STATUS_HINTS[status]

  const ruler = (
    <>
      <div className="relative" style={{ width, height: cap }}>
        <span
          className="absolute bottom-0 left-0 bg-current"
          style={{ width: tick, height: cap }}
        />
        <span
          className="absolute bottom-0 bg-current"
          style={{ left: tick, width: width - tick * 2, height: tick }}
        />
        <span
          className="absolute bottom-0 bg-current"
          style={{ left: width - tick, width: tick, height: cap }}
        />
      </div>
      <p className="mt-1 text-center text-[11px] leading-none opacity-70">{bar.label}</p>
    </>
  )

  return (
    <div
      className="pointer-events-none absolute bottom-3 z-10 sm:bottom-4"
      style={{ left: snap(12 + offsetLeft, dpr) }}
    >
      {status === 'unset' ? (
        <button
          type="button"
          className="pointer-events-auto flex cursor-pointer flex-col items-center rounded-lg border-2 border-destructive bg-background/95 px-2.5 py-1.5 text-destructive shadow-md backdrop-blur-sm outline-none hover:bg-background focus-visible:ring-3 focus-visible:ring-destructive/40"
          onClick={onSetScale}
        >
          <span className="mb-1.5 text-xs font-semibold uppercase">No scale set</span>
          {ruler}
          <span className="mt-1.5 text-[11px] leading-none underline underline-offset-2">
            Click to set the scale
          </span>
        </button>
      ) : (
        <div
          className={cn(
            'flex flex-col items-center rounded-lg px-2.5 py-1.5 text-foreground',
            MAP_OVERLAY_SURFACE
          )}
          aria-label={`Map scale ${bar.label}`}
        >
          {ruler}
          {hint ? <p className="mt-1.5 text-[11px] leading-none">{hint}</p> : null}
        </div>
      )}
    </div>
  )
}

function snap(cssPx: number, dpr: number) {
  return Math.round(cssPx * dpr) / dpr
}
