import { motion } from 'motion/react'
import type { ReactNode, Ref } from 'react'

import { useFlyingPosition } from '@/hooks/ui/use-flying-position'
import type { PopupSide } from '@/lib/map/popup-placement'
import { cn } from '@/lib/utils'

const TRANSITION = { duration: 0.16, ease: 'easeOut' } as const
const DIMMED_OPACITY = 0.15
const SIDE_FLIGHT_SECONDS = 0.1

// A box over the map. It moves to `left` and `top` as they change, and flies there when `slot`
// changes. With a `side`, it stands next to something: it grows out of it as it opens and closes,
// and a change of side is a quick flight.
export function MapPopup({
  left,
  top,
  slot,
  side,
  dimmed = false,
  className,
  ref,
  children
}: {
  left: number
  top: number
  slot: string | null
  side?: PopupSide
  dimmed?: boolean
  className?: string
  ref?: Ref<HTMLDivElement>
  children: ReactNode
}) {
  const { x, y } = useFlyingPosition(
    { x: left, y: top },
    slot !== null && side ? `${slot}-${side}` : slot,
    side ? SIDE_FLIGHT_SECONDS : undefined
  )
  const hidden = side ? { opacity: 0, scale: 0.94, x: side === 'right' ? -6 : 6 } : undefined

  return (
    <motion.div
      ref={ref}
      className={cn(
        'pointer-events-none absolute w-max rounded-md border bg-popover text-xs text-popover-foreground shadow-md',
        side === 'left' ? 'origin-right' : 'origin-left',
        className
      )}
      style={{ left: x, top: y }}
      initial={hidden ?? false}
      animate={{ opacity: dimmed ? DIMMED_OPACITY : 1, scale: 1, x: 0 }}
      exit={hidden}
      transition={TRANSITION}
    >
      {children}
    </motion.div>
  )
}
