import type { UnitPoint } from '@/lib/map/device-position'

// Screen points are pixels of the viewer, world points are pixels of the floor plan image.
export type MapPoint = {
  x: number
  y: number
}

export type MapSize = {
  width: number
  height: number
}

export type MapView = {
  scale: number
  position: MapPoint
  world: MapSize
}

export function toWorldPoint(point: MapPoint | null, view: MapView): MapPoint | null {
  if (!point || view.scale === 0 || view.world.width <= 0 || view.world.height <= 0) {
    return null
  }

  return {
    x: (point.x - view.position.x) / view.scale,
    y: (point.y - view.position.y) / view.scale
  }
}

// Null for a point outside the floor plan.
export function screenToWorld(point: MapPoint | null, view: MapView): MapPoint | null {
  const world = toWorldPoint(point, view)
  if (!world || world.x < 0 || world.y < 0) {
    return null
  }

  return world.x > view.world.width || world.y > view.world.height ? null : world
}

export function worldToScreen(point: MapPoint, view: MapView): MapPoint {
  return {
    x: view.position.x + point.x * view.scale,
    y: view.position.y + point.y * view.scale
  }
}

export function unitToWorld(point: UnitPoint, world: MapSize): MapPoint {
  return { x: point.nx * world.width, y: point.ny * world.height }
}

export function nearestPoint<T extends UnitPoint>(
  points: T[],
  target: MapPoint,
  world: MapSize,
  radius: number
) {
  let best: T | null = null
  let bestDistance = radius

  for (const point of points) {
    const { x, y } = unitToWorld(point, world)
    const distance = Math.hypot(x - target.x, y - target.y)
    if (distance <= bestDistance) {
      best = point
      bestDistance = distance
    }
  }

  return best
}

export function measureLength(points: MapPoint[]) {
  let total = 0
  for (let index = 1; index < points.length; index += 1) {
    const previous = points[index - 1]
    const current = points[index]
    total += Math.hypot(current.x - previous.x, current.y - previous.y)
  }
  return total
}
