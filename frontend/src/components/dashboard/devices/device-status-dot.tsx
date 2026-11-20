import { DeviceStatus } from '@/api/generated/model'
import { deviceStatusLabel } from '@/lib/devices'
import { cn } from '@/lib/utils'

const STATUS_CLASSES: Record<DeviceStatus, string> = {
  [DeviceStatus.active]: 'bg-emerald-500',
  [DeviceStatus.inactive]: 'bg-muted-foreground/50',
  [DeviceStatus.error]: 'bg-destructive'
}

export function DeviceStatusDot({ status }: { status: DeviceStatus | null }) {
  return (
    <span
      className={cn(
        'size-2 shrink-0 rounded-full',
        status ? STATUS_CLASSES[status] : 'border border-muted-foreground/60'
      )}
    >
      <span className="sr-only">{deviceStatusLabel(status)}</span>
    </span>
  )
}
