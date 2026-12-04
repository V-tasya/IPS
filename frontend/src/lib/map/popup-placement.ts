import type { MapPoint } from '@/lib/map/map-geometry'
import { clamp } from '@/lib/math'

// The part of the map a popup may cover, in pixels of the map element.
export type PopupBounds = { left: number; top: number; right: number; bottom: number }
export type PopupSize = { width: number; height: number }
export type PopupRect = PopupSize & { left: number; top: number }
export type PopupSide = 'left' | 'right'

// Kept between a popup and the edge of the map.
const EDGE_MARGIN_PX = 8

// Puts the popup's top-left corner at `left` and `top`, or as close as it gets while the whole
// popup stays on the map: at an edge it stops instead of going past it.
export function fitOnMap(left: number, top: number, size: PopupSize, bounds: PopupBounds) {
  return {
    left: clamp(
      left,
      bounds.left + EDGE_MARGIN_PX,
      Math.max(bounds.left, bounds.right - size.width) - EDGE_MARGIN_PX
    ),
    top: clamp(
      top,
      bounds.top + EDGE_MARGIN_PX,
      Math.max(bounds.top, bounds.bottom - size.height) - EDGE_MARGIN_PX
    )
  }
}

// Beside a target spanning `left` to `right` around `y`, level with its middle. On its right, or
// on its left where stopping at the edge of the map would put the popup over the target.
// A circle drawn on the map, as the span a popup beside it stands clear of.
export function besideTarget(center: MapPoint, radius: number) {
  return { left: center.x - radius, right: center.x + radius, y: center.y }
}

export function placeBeside(
  target: { left: number; right: number; y: number },
  size: PopupSize,
  bounds: PopupBounds,
  gap: number
): { left: number; top: number; side: PopupSide } {
  const top = target.y - size.height / 2
  const right = fitOnMap(target.right + gap, top, size, bounds)
  if (right.left >= target.right + gap - 0.5) {
    return { ...right, side: 'right' }
  }

  const left = fitOnMap(target.left - gap - size.width, top, size, bounds)
  return left.left + size.width <= target.left - gap + 0.5
    ? { ...left, side: 'left' }
    : { ...right, side: 'right' }
}

// The arrow of a mouse cursor, which hangs down and to the right of the point it shows.
const CURSOR_ARROW = { width: 14, height: 22 }

// Off the cursor towards the bottom right. Where stopping at the edge of the map would put it
// over the cursor's arrow, it goes to the left of the cursor, then above it, then both. `slot`
// names the corner it is in.
export function placeAtCursor(
  cursor: MapPoint,
  size: PopupSize,
  bounds: PopupBounds,
  offset: number
): { left: number; top: number; slot: string } {
  const arrow = { left: cursor.x, top: cursor.y, ...CURSOR_ARROW }
  const corners = [
    { slot: 'bottom-right', left: cursor.x + offset, top: cursor.y + offset },
    { slot: 'bottom-left', left: cursor.x - offset - size.width, top: cursor.y + offset },
    { slot: 'top-right', left: cursor.x + offset, top: cursor.y - offset - size.height },
    { slot: 'top-left', left: cursor.x - offset - size.width, top: cursor.y - offset - size.height }
  ]

  const placed = corners.map((corner) => ({
    slot: corner.slot,
    ...fitOnMap(corner.left, corner.top, size, bounds)
  }))
  return placed.find((place) => !overlaps({ ...place, ...size }, arrow, 0)) ?? placed[0]
}

// Under a target, lined up with its left edge.
export function placeUnder(target: PopupRect, size: PopupSize, bounds: PopupBounds, gap: number) {
  return fitOnMap(target.left, target.top + target.height + gap, size, bounds)
}

export function overlaps(a: PopupRect, b: PopupRect, margin: number) {
  return (
    a.left < b.left + b.width + margin &&
    b.left < a.left + a.width + margin &&
    a.top < b.top + b.height + margin &&
    b.top < a.top + a.height + margin
  )
}
