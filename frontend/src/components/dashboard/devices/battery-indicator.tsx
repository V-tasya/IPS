import { BatteryFull, BatteryLow, BatteryMedium, BatteryWarning } from 'lucide-react'

import { formatBattery } from '@/lib/devices'
import { cn } from '@/lib/utils'

const LOW_BATTERY = 15

function BatteryIcon({ level }: { level: number }) {
  const className = 'size-4'
  if (level <= LOW_BATTERY) {
    return <BatteryWarning aria-hidden className={className} />
  }

  if (level < 40) {
    return <BatteryLow aria-hidden className={className} />
  }

  return level < 75 ? (
    <BatteryMedium aria-hidden className={className} />
  ) : (
    <BatteryFull aria-hidden className={className} />
  )
}

export function BatteryIndicator({ level }: { level: number }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center gap-1 font-mono text-xs font-normal text-muted-foreground tabular-nums',
        level <= LOW_BATTERY && 'text-destructive'
      )}
    >
      <span className="sr-only">Battery</span>
      {formatBattery(level)}
      <BatteryIcon level={level} />
    </span>
  )
}
