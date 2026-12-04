import type { ReactNode } from 'react'

import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { isMapColor, MAP_COLORS, type MapColor } from '@/lib/map/map-colors'

export function SettingSection({
  title,
  description,
  action,
  children
}: {
  title: string
  description: string
  action?: ReactNode
  children: ReactNode
}) {
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="font-medium">{title}</p>
          <p className="text-muted-foreground">{description}</p>
        </div>
        {action}
      </div>
      {children}
    </div>
  )
}

export function SettingRow({
  label,
  htmlFor,
  children
}: {
  label: ReactNode
  htmlFor: string
  children: ReactNode
}) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <Label htmlFor={htmlFor} className="font-normal">
        {label}
      </Label>
      {children}
    </div>
  )
}

export function SettingSlider({
  id,
  label,
  min,
  max,
  step,
  value,
  disabled,
  onChange,
  onCommit
}: {
  id: string
  label: string
  min: number
  max: number
  step: number
  value: number
  disabled?: boolean
  onChange: (value: number) => void
  // Called once when the drag or key press ends, for values saved to the server.
  onCommit?: (value: number) => void
}) {
  return (
    <Slider
      id={id}
      className="w-full cursor-pointer sm:w-52"
      min={min}
      max={max}
      step={step}
      value={[value]}
      disabled={disabled}
      onValueChange={(next) => {
        const [first] = next
        if (Number.isFinite(first)) {
          onChange(first)
        }
      }}
      onValueCommit={(next) => {
        const [first] = next
        if (onCommit && Number.isFinite(first)) {
          onCommit(first)
        }
      }}
      aria-label={label}
    />
  )
}

function ColorSwatch({ color }: { color: MapColor }) {
  const entry = MAP_COLORS.find((item) => item.id === color)

  return (
    <span
      className="size-3 shrink-0 rounded-sm ring-1 ring-foreground/20"
      style={{ backgroundColor: entry?.hex }}
    />
  )
}

export function ColorSelect({
  id,
  value,
  onChange
}: {
  id: string
  value: MapColor
  onChange: (color: MapColor) => void
}) {
  return (
    <Select
      value={value}
      onValueChange={(next) => {
        if (isMapColor(next)) onChange(next)
      }}
    >
      <SelectTrigger id={id} className="w-full cursor-pointer sm:w-52">
        <SelectValue />
      </SelectTrigger>
      <SelectContent position="popper" side="bottom" align="end">
        {MAP_COLORS.map((item) => (
          <SelectItem key={item.id} value={item.id} className="cursor-pointer">
            <ColorSwatch color={item.id} />
            {item.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
