import { animate } from 'motion'

export function animateNumber(
  from: number,
  to: number,
  durationMs: number,
  onUpdate: (value: number) => void,
  onComplete?: () => void
) {
  if (from === to) {
    onComplete?.()
    return () => {}
  }

  const controls = animate(from, to, {
    duration: durationMs / 1000,
    ease: 'easeOut',
    onUpdate,
    onComplete
  })

  return () => controls.stop()
}
