import { Ruler } from 'lucide-react'
import { useState } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useStartCalibration } from '@/hooks/map/use-start-calibration'
import { toMeters, type MapCalibration, type MapLengthUnit } from '@/lib/map/map-scale'
import { cn } from '@/lib/utils'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'

function pixelsPerUnit({ metersPerPixel, unit }: MapCalibration) {
  const pixels = toMeters(1, unit) / metersPerPixel
  return `${pixels.toFixed(pixels < 10 ? 2 : 1)} px / ${unit}`
}

export function FloorPlanScale() {
  const picking = useMapCalibrationStore((state) => state.picking)
  const start = useMapCalibrationStore((state) => state.start)
  const end = useMapCalibrationStore((state) => state.end)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const cancel = useMapCalibrationStore((state) => state.cancel)
  const apply = useMapCalibrationStore((state) => state.apply)
  const clearScale = useMapCalibrationStore((state) => state.clearScale)
  const startCalibration = useStartCalibration()
  const [length, setLength] = useState('')
  const [unit, setUnit] = useState<MapLengthUnit>(calibration?.unit ?? 'm')
  const ready = Boolean(start && end && !picking)
  const idle = !picking && !ready
  const unset = idle && !calibration

  const onApply = () => {
    const value = Number(length)
    if (!Number.isFinite(value) || value <= 0) {
      return
    }

    if (apply(value, unit)) {
      setLength('')
    }
  }

  return (
    <div
      className={cn(
        'space-y-2.5 rounded-lg border px-2.5 py-2',
        unset && 'border-destructive/60 bg-destructive/5'
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Ruler aria-hidden className="size-4 text-muted-foreground" />
          Scale
        </p>
        {unset ? (
          <p className="text-xs font-semibold text-destructive underline underline-offset-2">
            Not set
          </p>
        ) : null}
        {idle && calibration ? (
          <p className="font-mono text-xs text-muted-foreground tabular-nums">
            {pixelsPerUnit(calibration)}
          </p>
        ) : null}
      </div>
      {unset ? <p className="text-xs text-muted-foreground">Mark known distance on map.</p> : null}
      {picking ? (
        <p className="text-xs text-muted-foreground">
          {start
            ? 'Step 2 of 3: click the second point.'
            : 'Step 1 of 3: click the first point on the map.'}
        </p>
      ) : null}
      {ready ? (
        <>
          <p className="text-xs text-muted-foreground">
            Step 3 of 3: enter the real length between the points.
          </p>
          <div className="flex items-center gap-2">
            <Input
              id="floor-plan-scale-length"
              className="appearance-none font-mono tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              placeholder="Length"
              aria-label="Segment length"
              value={length}
              onChange={(event) => setLength(event.target.value)}
            />
            <Select
              value={unit}
              onValueChange={(value) => {
                if (value === 'm' || value === 'ft') {
                  setUnit(value)
                }
              }}
            >
              <SelectTrigger className="w-16 shrink-0 cursor-pointer" aria-label="Length unit">
                <SelectValue />
              </SelectTrigger>
              <SelectContent
                className="h-auto w-16 min-w-16 p-1 **:data-[position=popper]:h-auto!"
                position="popper"
                side="bottom"
                align="end"
              >
                <SelectItem value="m" className="cursor-pointer">
                  m
                </SelectItem>
                <SelectItem value="ft" className="cursor-pointer">
                  ft
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </>
      ) : null}
      <div className="flex gap-2">
        {ready ? (
          <Button type="button" size="sm" className="flex-1" onClick={onApply}>
            Apply
          </Button>
        ) : null}
        {idle ? (
          <Button
            type="button"
            size="sm"
            variant={calibration ? 'outline' : 'destructive'}
            className="flex-1"
            onClick={startCalibration}
          >
            {calibration ? 'Change' : 'Set scale'}
          </Button>
        ) : null}
        {idle ? null : (
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className={ready ? undefined : 'flex-1'}
            onClick={cancel}
          >
            Cancel
          </Button>
        )}
        {idle && calibration ? (
          <Button type="button" size="sm" variant="ghost" onClick={clearScale}>
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  )
}
