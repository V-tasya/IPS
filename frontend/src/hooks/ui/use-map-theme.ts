import { useMemo } from 'react'

import { useTheme } from '@/hooks/ui/use-theme'
import { readMapTheme } from '@/lib/map/map-theme'

export function useMapTheme() {
  const { theme } = useTheme()
  return useMemo(() => readMapTheme(theme), [theme])
}
