import type { WifiNetworkName as WifiNetworkNameParts } from '@/lib/wifi'

export function WifiNetworkName({ name, detail }: WifiNetworkNameParts) {
  return (
    <span className="flex min-w-0 items-baseline gap-1.5">
      <span className="truncate">{name}</span>
      {detail ? <span className="shrink-0 font-normal text-muted-foreground">{detail}</span> : null}
    </span>
  )
}
