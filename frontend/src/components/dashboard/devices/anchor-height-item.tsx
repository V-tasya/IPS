import { useId, useState, type FormEvent } from 'react'

import { errorMessage } from '@/api/error'
import {
  setDevicePlacementBodyZMOneMax,
  setDevicePlacementBodyZMOneMin
} from '@/api/generated/devices/devices.zod'
import type { AnchorPlacementResponse } from '@/api/generated/model'
import { DetailAction, DetailItem } from '@/components/dashboard/sidebar/sidebar-row'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { formatHeight, parseHeight } from '@/lib/devices'

type AnchorHeightProps = {
  deviceId: string
  deviceName: string
  placement: AnchorPlacementResponse
}

// The anchor's height above the floor, changed in a dialog like the scale of the map.
export function AnchorHeightItem(props: AnchorHeightProps) {
  const [open, setOpen] = useState(false)

  return (
    <DetailItem
      label={
        <span className="flex items-baseline gap-2">
          Height
          <DetailAction onClick={() => setOpen(true)}>Change</DetailAction>
        </span>
      }
    >
      {formatHeight(props.placement.z_m)}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          {open ? <HeightForm {...props} onDone={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </DetailItem>
  )
}

function HeightForm({
  deviceId,
  deviceName,
  placement,
  onDone
}: AnchorHeightProps & { onDone: () => void }) {
  const inputId = useId()
  const { setPlacement } = useDeviceMutations()
  const [text, setText] = useState(String(placement.z_m))
  const height = parseHeight(text, setDevicePlacementBodyZMOneMin, setDevicePlacementBodyZMOneMax)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (height === null) {
      return
    }
    if (height === placement.z_m) {
      onDone()
      return
    }
    setPlacement.mutate(
      {
        deviceId,
        data: { map_id: placement.map_id, x_m: placement.x_m, y_m: placement.y_m, z_m: height }
      },
      { onSuccess: onDone }
    )
  }

  return (
    <form className="contents" onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>Anchor height</DialogTitle>
        <DialogDescription>
          How high {deviceName} hangs above the floor of this map.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="font-normal">
          Height (m)
        </Label>
        <Input
          id={inputId}
          type="number"
          inputMode="decimal"
          min={setDevicePlacementBodyZMOneMin}
          max={setDevicePlacementBodyZMOneMax}
          step={0.05}
          value={text}
          aria-invalid={height === null}
          className="font-mono tabular-nums"
          onChange={(event) => setText(event.target.value)}
        />
        {setPlacement.error ? (
          <p role="alert" className="text-xs text-destructive">
            {errorMessage(setPlacement.error)}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={height === null || setPlacement.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}
