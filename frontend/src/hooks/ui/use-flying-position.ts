import {
  animate,
  useMotionValue,
  useReducedMotion,
  type AnimationPlaybackControls
} from 'motion/react'
import { useEffect, useLayoutEffect, useRef } from 'react'

type Point = { x: number; y: number }

// Follows `target` exactly while it moves. When `slot` changes, it flies to the new place
// instead of jumping. The flight blends from where it started to wherever the target is now, so
// it lands on a moving target in a fixed time and then follows it exactly again. A `null` slot is
// a place not worked out yet, so leaving it is a jump.
export function useFlyingPosition(target: Point, slot: string | null, seconds = 0.2) {
  const x = useMotionValue(target.x)
  const y = useMotionValue(target.y)
  const reduceMotion = useReducedMotion()
  const slotRef = useRef(slot)
  const targetRef = useRef(target)
  const flightRef = useRef<{ from: Point; progress: number } | null>(null)
  const controlsRef = useRef<AnimationPlaybackControls | null>(null)

  useLayoutEffect(() => {
    const place = () => {
      const to = targetRef.current
      const flight = flightRef.current
      if (!flight) {
        x.set(to.x)
        y.set(to.y)
        return
      }

      x.set(flight.from.x + (to.x - flight.from.x) * flight.progress)
      y.set(flight.from.y + (to.y - flight.from.y) * flight.progress)
    }

    targetRef.current = { x: target.x, y: target.y }
    if (slot !== slotRef.current) {
      const from = slotRef.current
      slotRef.current = slot
      controlsRef.current?.stop()
      flightRef.current = null
      if (from !== null && slot !== null && !reduceMotion) {
        const flight = { from: { x: x.get(), y: y.get() }, progress: 0 }
        flightRef.current = flight
        controlsRef.current = animate(0, 1, {
          duration: seconds,
          ease: 'easeOut',
          onUpdate: (progress) => {
            flight.progress = progress
            place()
          },
          onComplete: () => {
            flightRef.current = null
            place()
          }
        })
      }
    }
    place()
  }, [reduceMotion, seconds, slot, target.x, target.y, x, y])

  useEffect(() => () => controlsRef.current?.stop(), [])

  return { x, y }
}
