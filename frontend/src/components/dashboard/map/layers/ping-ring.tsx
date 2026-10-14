import { useEffect, useState } from 'react'
import { Circle } from 'react-konva'

import { animateNumber } from '@/lib/animate'

export function PingRing({
  x,
  y,
  size,
  token,
  color
}: {
  x: number
  y: number
  size: number
  token: number
  color: string
}) {
  const [progress, setProgress] = useState(0)

  useEffect(() => {
    if (token === 0) {
      return
    }

    const pulseMs = 380
    const gapMs = 160
    const cycleMs = pulseMs + gapMs
    const totalMs = pulseMs * 2 + gapMs
    let active = true

    const stop = animateNumber(
      0,
      totalMs,
      totalMs,
      (elapsed) => {
        if (!active) {
          return
        }

        const cycle = Math.min(1, Math.floor(elapsed / cycleMs))
        const intoCycle = elapsed - cycle * cycleMs
        setProgress(intoCycle >= pulseMs ? 0 : intoCycle / pulseMs)
      },
      () => {
        if (active) {
          setProgress(0)
        }
      },
      'linear'
    )

    return () => {
      active = false
      stop()
    }
  }, [token])

  if (progress <= 0) {
    return null
  }

  return (
    <Circle
      x={x}
      y={y}
      radius={size + 6 + progress * size}
      stroke={color}
      strokeWidth={3}
      opacity={1 - progress}
      listening={false}
    />
  )
}
