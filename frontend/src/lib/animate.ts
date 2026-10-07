import { animate } from 'motion'

// Animate a numeric value (e.g. panel width in px) with Motion.
export function animateNumber(
  from: number,
  to: number,
  durationMs: number,
  onUpdate: (value: number) => void,
  onComplete?: () => void,
  ease: 'easeOut' | 'linear' | ((progress: number) => number) = 'easeOut'
) {
  if (from === to) {
    onComplete?.()
    return () => {}
  }

  const controls = animate(from, to, {
    duration: durationMs / 1000,
    ease,
    onUpdate,
    onComplete
  })

  return () => controls.stop()
}
