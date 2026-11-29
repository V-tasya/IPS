import type { ReactNode } from 'react'

import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'

export function LabeledSwitch({
  id,
  label,
  ariaLabel,
  checked,
  disabled,
  size = 'default',
  action,
  onChange
}: {
  id: string
  label: string
  ariaLabel: string
  checked: boolean
  disabled?: boolean
  size?: 'sm' | 'default'
  // Shown right after the label.
  action?: ReactNode
  onChange: (checked: boolean) => void
}) {
  return (
    <div className={cn('flex items-center justify-between', size === 'sm' ? 'gap-3' : 'gap-4')}>
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <Label htmlFor={id} className="cursor-pointer font-normal">
          {label}
        </Label>
        {action}
      </div>
      <Switch
        id={id}
        size={size}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(next) => onChange(next === true)}
        aria-label={ariaLabel}
      />
    </div>
  )
}
