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
import { saveFloorPlanScale } from '@/hooks/map/use-floor-plan'
import type { MapLengthUnit } from '@/lib/map/map-scale'
import { useMapCalibrationStore } from '@/stores/ui/map-calibration-store'

// The steps of setting the scale, once it was started from the details above.
export function FloorPlanScale() {
  const picking = useMapCalibrationStore((state) => state.picking)
  const start = useMapCalibrationStore((state) => state.start)
  const end = useMapCalibrationStore((state) => state.end)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const cancel = useMapCalibrationStore((state) => state.cancel)
  const apply = useMapCalibrationStore((state) => state.apply)
  const [length, setLength] = useState('')
  const [unit, setUnit] = useState<MapLengthUnit>(calibration?.unit ?? 'm')
  const ready = Boolean(start && end && !picking)

  const onApply = () => {
    const value = Number(length)
    if (!Number.isFinite(value) || value <= 0) {
      return
    }

    const applied = apply(value, unit)
    if (applied) {
      setLength('')
      void saveFloorPlanScale(applied.metersPerPixel)
    }
  }

  if (!picking && !ready) {
    return null
  }

  return (
    <div className="space-y-2.5">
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
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className={ready ? undefined : 'flex-1'}
          onClick={cancel}
        >
          Cancel
        </Button>
      </div>
    </div>
  )
}
