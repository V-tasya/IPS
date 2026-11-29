import type { ComponentProps } from 'react'

import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

// A number field without the up and down arrows browsers add to it.
export function NumberInput({ className, ...props }: Omit<ComponentProps<typeof Input>, 'type'>) {
  return (
    <Input
      type="number"
      inputMode="decimal"
      className={cn(
        '[appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none',
        className
      )}
      {...props}
    />
  )
}
