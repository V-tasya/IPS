import { WifiOff } from 'lucide-react'

import { cn } from '@/lib/utils'
import type { WifiSignalLevel } from '@/lib/wifi/networks'

// Lucide's Wi-Fi arcs, from the dot up. A level lights that many of them and dims the rest, so
// every level has the same shape and sits level with the text next to it.
const ARCS = [
  'M12 20h.01',
  'M8.5 16.429a5 5 0 0 1 7 0',
  'M5 12.859a10 10 0 0 1 14 0',
  'M2 8.82a15 15 0 0 1 20 0'
]

export function WifiSignalIcon({ level }: { level: WifiSignalLevel }) {
  if (level === 0) {
    return <WifiOff aria-hidden className="size-4 shrink-0 text-muted-foreground" />
  }

  return (
    <svg
      aria-hidden
      viewBox="0 0.5 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="size-4 shrink-0 text-muted-foreground"
    >
      {ARCS.map((arc, index) => (
        <path key={arc} d={arc} className={cn(index >= level && 'opacity-25')} />
      ))}
    </svg>
  )
}
