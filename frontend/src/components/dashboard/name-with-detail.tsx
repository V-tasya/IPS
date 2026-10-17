import { cn } from '@/lib/utils'

// `mono` picks the part that is a value, like the end of a BSSID or a channel number.
export function NameWithDetail({
  name,
  detail,
  mono = 'detail'
}: {
  name: string
  detail: string | null
  mono?: 'name' | 'detail'
}) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className={cn('truncate', mono === 'name' && 'font-mono')}>{name}</span>
      {detail ? (
        <span
          className={cn(
            'shrink-0 font-normal text-muted-foreground',
            mono === 'detail' && 'font-mono'
          )}
        >
          {detail}
        </span>
      ) : null}
    </span>
  )
}
