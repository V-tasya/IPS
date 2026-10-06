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
import { useMapCalibrationStore, type MapLengthUnit } from '@/stores/ui/map-calibration-store'
import { useMapMeasureStore } from '@/stores/ui/map-measure-store'

export function FloorPlanScale() {
  const picking = useMapCalibrationStore((state) => state.picking)
  const start = useMapCalibrationStore((state) => state.start)
  const end = useMapCalibrationStore((state) => state.end)
  const calibration = useMapCalibrationStore((state) => state.calibration)
  const begin = useMapCalibrationStore((state) => state.begin)
  const cancel = useMapCalibrationStore((state) => state.cancel)
  const apply = useMapCalibrationStore((state) => state.apply)
  const clearScale = useMapCalibrationStore((state) => state.clearScale)
  const [length, setLength] = useState('')
  const [unit, setUnit] = useState<MapLengthUnit>(calibration?.unit ?? 'm')
  const ready = Boolean(start && end && !picking)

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
    <div className="space-y-2">
      <p className="text-xs font-medium">Map scale</p>
      {calibration && !picking && !ready ? (
        <p className="text-xs text-muted-foreground">Configured</p>
      ) : null}
      {picking && !start ? (
        <p className="text-xs text-muted-foreground">Click the first point on the map.</p>
      ) : null}
      {picking && start ? (
        <p className="text-xs text-muted-foreground">Click the second point.</p>
      ) : null}
      {ready ? (
        <div className="flex items-center gap-2">
          <Input
            id="floor-plan-scale-length"
            className="appearance-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
              className="h-auto w-16 min-w-16 p-1 [&_[data-position=popper]]:!h-auto"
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
      ) : null}
      <div className="flex gap-2">
        {ready ? (
          <Button type="button" className="flex-1" onClick={onApply}>
            Apply
          </Button>
        ) : (
          <Button
            type="button"
            variant="outline"
            className="flex-1"
            onClick={() => {
              useMapMeasureStore.getState().clear()
              begin()
            }}
          >
            Set scale
          </Button>
        )}
        {picking || ready ? (
          <Button type="button" variant="ghost" onClick={cancel}>
            Cancel
          </Button>
        ) : null}
        {calibration && !picking && !ready ? (
          <Button type="button" variant="ghost" onClick={clearScale}>
            Clear
          </Button>
        ) : null}
      </div>
    </div>
  )
}
