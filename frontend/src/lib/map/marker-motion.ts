const MAX_GAP_MS = 2_000
const MAX_DURATION_MS = 1_000
const AVERAGE_WEIGHT = 0.3

// The average time between a tag's positions, or null when the marker should jump.
export function averageInterval(average: number | null, gapMs: number | null) {
  if (gapMs === null || gapMs > MAX_GAP_MS) {
    return null
  }

  return average === null ? gapMs : average + (gapMs - average) * AVERAGE_WEIGHT
}

// The marker moves for about as long as the tag takes to report again, so it reaches each
// position as the next one comes in.
export function motionDuration(averageMs: number) {
  return Math.min(averageMs, MAX_DURATION_MS)
}
