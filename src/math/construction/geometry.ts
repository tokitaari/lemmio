import type { Curve, Pt } from './types'

/**
 * Tolerances for comparing constructed figures (E5): the tools snap to
 * 0,5 cm and 1°, so a figure on the grid is exact; ε only absorbs rounding
 * errors of floating point. One grid step off is wrong.
 */
export const EPS_LENGTH = 0.01
export const EPS_ANGLE = 0.01

const RAD = Math.PI / 180
/** Tangency tolerance for intersections (two curves that touch meet once). */
const TOUCH = 1e-9

export function pt(x: number, y: number): Pt {
  return { x, y }
}

/** Degrees in [0, 360). */
export function normalizeDegrees(degrees: number): number {
  const rest = degrees % 360
  const value = rest < 0 ? rest + 360 : rest
  return value >= 360 - 1e-9 ? 0 : value
}

export function distanceBetween(p: Pt, q: Pt): number {
  return Math.hypot(q.x - p.x, q.y - p.y)
}

export function midpointOf(p: Pt, q: Pt): Pt {
  return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
}

/** Direction from `from` to `to` in degrees, counterclockwise from the positive x-axis, in [0, 360). */
export function directionOf(from: Pt, to: Pt): number {
  return normalizeDegrees(Math.atan2(to.y - from.y, to.x - from.x) / RAD)
}

/** The point at `length` cm from `origin` in `direction` (degrees). */
export function polarPoint(origin: Pt, length: number, direction: number): Pt {
  return { x: origin.x + length * Math.cos(direction * RAD), y: origin.y + length * Math.sin(direction * RAD) }
}

/** Counterclockwise turn from one direction to another, in [0, 360). */
export function ccwAngle(fromDirection: number, toDirection: number): number {
  return normalizeDegrees(toDirection - fromDirection)
}

/** The angle at `vertex` between the rays to `p` and to `q`, in [0, 180]. */
export function innerAngle(vertex: Pt, p: Pt, q: Pt): number {
  const turn = ccwAngle(directionOf(vertex, p), directionOf(vertex, q))
  return turn > 180 ? 360 - turn : turn
}

/** Converts an angle that may be reflex (e.g. 250°) to the angle between its legs (110°). */
export function legAngle(value: number): number {
  const turn = normalizeDegrees(value)
  return turn > 180 ? 360 - turn : turn
}

export function sameLength(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPS_LENGTH
}

export function sameAngle(a: number, b: number): boolean {
  return Math.abs(a - b) <= EPS_ANGLE
}

export function samePoint(p: Pt, q: Pt): boolean {
  return distanceBetween(p, q) <= EPS_LENGTH
}

/** Equal directions up to ε (359,995° and 0° are the same). */
export function sameDirection(a: number, b: number): boolean {
  const turn = ccwAngle(a, b)
  return turn <= EPS_ANGLE || 360 - turn <= EPS_ANGLE
}

/** Directions of parallel lines: equal or opposite. */
export function sameLineDirection(a: number, b: number): boolean {
  return sameDirection(a, b) || sameDirection(a, b + 180)
}

/** Distance of `p` from the line through `point` in `direction`. */
export function distanceToLine(p: Pt, point: Pt, direction: number): number {
  const ux = Math.cos(direction * RAD)
  const uy = Math.sin(direction * RAD)
  return Math.abs(ux * (p.y - point.y) - uy * (p.x - point.x))
}

/** Rounds to the 0,5-cm grid of lengths. */
export function roundToHalf(value: number): number {
  return Math.round(value * 2) / 2
}

type Carrier = { kind: 'line'; point: Pt; direction: number } | { kind: 'circle'; center: Pt; radius: number }

/** The infinite line or the full circle a curve lies on. */
function carrierOf(curve: Curve): Carrier {
  switch (curve.kind) {
    case 'line':
      return curve
    case 'ray':
      return { kind: 'line', point: curve.origin, direction: curve.direction }
    case 'segment':
      return { kind: 'line', point: curve.from, direction: directionOf(curve.from, curve.to) }
    case 'circle':
    case 'arc':
      return { kind: 'circle', center: curve.center, radius: curve.radius }
  }
}

function lineLine(p1: Pt, d1: number, p2: Pt, d2: number): Pt[] {
  const u1 = { x: Math.cos(d1 * RAD), y: Math.sin(d1 * RAD) }
  const u2 = { x: Math.cos(d2 * RAD), y: Math.sin(d2 * RAD) }
  const cross = u1.x * u2.y - u1.y * u2.x
  if (Math.abs(cross) < 1e-12) return []
  const t = ((p2.x - p1.x) * u2.y - (p2.y - p1.y) * u2.x) / cross
  return [{ x: p1.x + t * u1.x, y: p1.y + t * u1.y }]
}

function circleLine(center: Pt, radius: number, point: Pt, direction: number): Pt[] {
  const ux = Math.cos(direction * RAD)
  const uy = Math.sin(direction * RAD)
  // Foot of the perpendicular from the center onto the line.
  const t = (center.x - point.x) * ux + (center.y - point.y) * uy
  const foot = { x: point.x + t * ux, y: point.y + t * uy }
  const h = distanceBetween(center, foot)
  const tolerance = TOUCH * Math.max(1, radius)
  if (h > radius + tolerance) return []
  if (Math.abs(h - radius) <= tolerance) return [foot]
  const s = Math.sqrt(radius * radius - h * h)
  return [
    { x: foot.x - s * ux, y: foot.y - s * uy },
    { x: foot.x + s * ux, y: foot.y + s * uy },
  ]
}

function circleCircle(c1: Pt, r1: number, c2: Pt, r2: number): Pt[] {
  const d = distanceBetween(c1, c2)
  if (d < 1e-12) return []
  const tolerance = TOUCH * Math.max(1, r1, r2)
  if (d > r1 + r2 + tolerance || d < Math.abs(r1 - r2) - tolerance) return []
  const a = (d * d + r1 * r1 - r2 * r2) / (2 * d)
  const ux = (c2.x - c1.x) / d
  const uy = (c2.y - c1.y) / d
  const base = { x: c1.x + a * ux, y: c1.y + a * uy }
  const h2 = r1 * r1 - a * a
  if (h2 <= tolerance * Math.max(1, r1)) return [base]
  const h = Math.sqrt(h2)
  return [
    { x: base.x - h * uy, y: base.y + h * ux },
    { x: base.x + h * uy, y: base.y - h * ux },
  ]
}

function carrierIntersections(a: Carrier, b: Carrier): Pt[] {
  if (a.kind === 'line' && b.kind === 'line') return lineLine(a.point, a.direction, b.point, b.direction)
  if (a.kind === 'circle' && b.kind === 'circle') return circleCircle(a.center, a.radius, b.center, b.radius)
  if (a.kind === 'circle' && b.kind === 'line') return circleLine(a.center, a.radius, b.point, b.direction)
  if (a.kind === 'line' && b.kind === 'circle') return circleLine(b.center, b.radius, a.point, a.direction)
  return []
}

/** True if `p` lies on the curve (up to EPS_LENGTH, ends included). */
export function curveContains(curve: Curve, p: Pt): boolean {
  const carrier = carrierOf(curve)
  if (carrier.kind === 'line') {
    if (distanceToLine(p, carrier.point, carrier.direction) > EPS_LENGTH) return false
  } else if (Math.abs(distanceBetween(carrier.center, p) - carrier.radius) > EPS_LENGTH) {
    return false
  }
  switch (curve.kind) {
    case 'line':
    case 'circle':
      return true
    case 'ray': {
      const along = (p.x - curve.origin.x) * Math.cos(curve.direction * RAD) + (p.y - curve.origin.y) * Math.sin(curve.direction * RAD)
      return along >= -EPS_LENGTH
    }
    case 'segment': {
      const length = distanceBetween(curve.from, curve.to)
      if (length === 0) return samePoint(p, curve.from)
      const along =
        ((p.x - curve.from.x) * (curve.to.x - curve.from.x) + (p.y - curve.from.y) * (curve.to.y - curve.from.y)) / length
      return along >= -EPS_LENGTH && along <= length + EPS_LENGTH
    }
    case 'arc': {
      if (samePoint(p, curve.center)) return false
      const turn = ccwAngle(curve.start, directionOf(curve.center, p))
      // ε as an arc length on the circle.
      const slack = (EPS_LENGTH / Math.max(curve.radius, EPS_LENGTH)) / RAD
      return turn <= curve.sweep + slack || 360 - turn <= slack
    }
  }
}

/**
 * Intersection points of two curves (0, 1 or 2; points closer than
 * EPS_LENGTH count once). Equal lines or circles have no intersection
 * points.
 */
export function intersectCurves(a: Curve, b: Curve): Pt[] {
  const found: Pt[] = []
  for (const p of carrierIntersections(carrierOf(a), carrierOf(b))) {
    if (curveContains(a, p) && curveContains(b, p) && !found.some((q) => samePoint(p, q))) found.push(p)
  }
  return found
}
