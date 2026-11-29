import { useId, useState, type FormEvent, type ReactNode } from 'react'

import { errorMessage } from '@/api/error'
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
import { formatHeight, parseHeight } from '@/lib/devices'

export type HeightSave = {
  save: (height: number, onSuccess: () => void) => void
  reset: () => void
  isPending: boolean
  error: unknown
}

type HeightItemProps = {
  value: number
  title: string
  description: ReactNode
  min: number
  max: number
  mutation: HeightSave
}

// A height above the floor, changed in a dialog like the scale of the map.
export function HeightItem(props: HeightItemProps) {
  const [open, setOpen] = useState(false)

  return (
    <DetailItem
      label={
        <span className="flex items-baseline gap-2">
          Height
          <DetailAction
            onClick={() => {
              props.mutation.reset()
              setOpen(true)
            }}
          >
            Change
          </DetailAction>
        </span>
      }
    >
      {formatHeight(props.value)}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          {open ? <HeightForm {...props} onDone={() => setOpen(false)} /> : null}
        </DialogContent>
      </Dialog>
    </DetailItem>
  )
}

function HeightForm({
  value,
  title,
  description,
  min,
  max,
  mutation,
  onDone
}: HeightItemProps & { onDone: () => void }) {
  const inputId = useId()
  const [text, setText] = useState(String(value))
  const height = parseHeight(text, min, max)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (height === null) {
      return
    }
    if (height === value) {
      onDone()
      return
    }
    mutation.save(height, onDone)
  }

  return (
    <form className="contents" onSubmit={onSubmit}>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor={inputId} className="font-normal">
          Height (m)
        </Label>
        <Input
          id={inputId}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={0.05}
          value={text}
          aria-invalid={height === null}
          className="font-mono tabular-nums"
          onChange={(event) => setText(event.target.value)}
        />
        {mutation.error ? (
          <p role="alert" className="text-xs text-destructive">
            {errorMessage(mutation.error)}
          </p>
        ) : null}
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" disabled={height === null || mutation.isPending}>
          Save
        </Button>
      </DialogFooter>
    </form>
  )
}
