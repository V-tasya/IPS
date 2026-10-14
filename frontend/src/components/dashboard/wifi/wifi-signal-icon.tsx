import { Wifi, WifiHigh, WifiLow, WifiOff, WifiZero } from 'lucide-react'

import type { WifiSignalLevel } from '@/lib/wifi/networks'

const SIGNAL_ICONS = [WifiOff, WifiZero, WifiLow, WifiHigh, Wifi] as const

export function WifiSignalIcon({ level }: { level: WifiSignalLevel }) {
  const Icon = SIGNAL_ICONS[level]

  return <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
}
