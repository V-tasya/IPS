import { useState } from 'react'

import { errorMessage } from '@/api/error'
import {
  setDevicePlacementBodyZMOneMax,
  setDevicePlacementBodyZMOneMin
} from '@/api/generated/devices/devices.zod'
import type { AnchorPlacementResponse } from '@/api/generated/model'
import { Input } from '@/components/ui/input'
import { useDeviceMutations } from '@/hooks/api/use-devices'
import { parseHeight } from '@/lib/devices'

// The anchor's height above the floor, saved when the field loses focus or on Enter.
export function AnchorHeightField({
  deviceId,
  placement
}: {
  deviceId: string
  placement: AnchorPlacementResponse
}) {
  const { setPlacement } = useDeviceMutations()
  const [draft, setDraft] = useState<string | null>(null)
  const value = draft ?? String(placement.z_m)
  const height = parseHeight(value, setDevicePlacementBodyZMOneMin, setDevicePlacementBodyZMOneMax)

  const commit = () => {
    if (draft === null) {
      return
    }
    if (height === null || height === placement.z_m) {
      setDraft(null)
      return
    }
    setPlacement.mutate(
      {
        deviceId,
        data: { map_id: placement.map_id, x_m: placement.x_m, y_m: placement.y_m, z_m: height }
      },
      { onSettled: () => setDraft(null) }
    )
  }

  return (
    <span className="flex flex-col items-end gap-0.5">
      <span className="flex items-center gap-1">
        <Input
          type="number"
          inputMode="decimal"
          min={setDevicePlacementBodyZMOneMin}
          max={setDevicePlacementBodyZMOneMax}
          step={0.05}
          value={value}
          aria-label="Anchor height in meters"
          aria-invalid={height === null}
          disabled={setPlacement.isPending}
          className="h-7 w-20 text-right font-mono tabular-nums"
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.currentTarget.blur()
            }
          }}
        />
        m
      </span>
      {setPlacement.error ? (
        <span role="alert" className="font-sans text-xs text-destructive">
          {errorMessage(setPlacement.error)}
        </span>
      ) : null}
    </span>
  )
}
