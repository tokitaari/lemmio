import {
  directionOf,
  distanceBetween,
  EPS_LENGTH,
  intersectCurves,
  normalizeDegrees,
  polarPoint,
  roundToHalf,
  samePoint,
  type Pt,
} from '../math'
import { curveOf, MAX_RADIUS, onSheet, type BoardObject, type BoardState, type Sheet } from './board'

/** Raster of the tools (E5): lengths and radii in 0,5 cm, directions in 1°. */
export const LENGTH_STEP = 0.5
export const DIRECTION_STEP = 1
/** Bild↑/Bild↓: directions in 10°, radii in 1 cm. */
export const DIRECTION_PAGE = 10
export const RADIUS_PAGE = 1
/** Shortest segment and smallest radius. */
export const MIN_LENGTH = LENGTH_STEP

/** Where two intersections of the same pair of curves lie relative to each other. */
export type SnapSide = 'oben' | 'unten' | 'links' | 'rechts'

/**
 * Why a point is a snap point (Fangpunkt):
 * - `named`: a named point (given, or named by the learner)
 * - `end`: an end of a drawn segment that has no name
 * - `intersection`: where two curves meet on the sheet; `side` tells the two
 *   intersections of the same pair apart
 */
export type SnapOrigin =
  | { readonly kind: 'named'; readonly name: string }
  | { readonly kind: 'end'; readonly segment: string; readonly which: 'from' | 'to' }
  | {
      readonly kind: 'intersection'
      readonly curves: readonly [string, string]
      readonly side: SnapSide | null
    }

export interface SnapPoint {
  readonly at: Pt
  readonly origin: SnapOrigin
}

const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, 'de')

function sidesOf(p: Pt, q: Pt): [SnapSide, SnapSide] {
  if (Math.abs(p.y - q.y) >= Math.abs(p.x - q.x)) return p.y > q.y ? ['oben', 'unten'] : ['unten', 'oben']
  return p.x < q.x ? ['links', 'rechts'] : ['rechts', 'links']
}

/**
 * The snap points of the board in keyboard order: named points by name, then
 * the others in the order they appeared (for each object in drawing order its
 * unnamed ends, then its intersections with the objects before it). Points
 * that coincide (up to EPS_LENGTH) count once; a name wins. Only points on
 * the sheet count. Midpoints of segments and grid points are no snap points.
 */
export function snapPoints(state: BoardState): SnapPoint[] {
  const found: SnapPoint[] = []
  const add = (at: Pt, origin: SnapOrigin) => {
    if (onSheet(at, state.sheet) && !found.some((s) => samePoint(s.at, at))) found.push({ at, origin })
  }
  const points = state.objects.flatMap((o) => (o.kind === 'point' ? [o] : [])).sort(byName)
  for (const p of points) add(p.at, { kind: 'named', name: p.name })

  const seen: BoardObject[] = []
  for (const object of state.objects) {
    if (object.kind === 'point') continue
    if (object.kind === 'segment') {
      add(object.from, { kind: 'end', segment: object.id, which: 'from' })
      add(object.to, { kind: 'end', segment: object.id, which: 'to' })
    }
    const curve = curveOf(object)
    if (curve) {
      for (const before of seen) {
        const other = curveOf(before)
        if (!other) continue
        const meets = intersectCurves(other, curve).filter((p) => onSheet(p, state.sheet))
        const [first, second] = meets
        if (first && second) {
          const [a, b] = sidesOf(first, second)
          add(first, { kind: 'intersection', curves: [before.id, object.id], side: a })
          add(second, { kind: 'intersection', curves: [before.id, object.id], side: b })
        } else if (first) {
          add(first, { kind: 'intersection', curves: [before.id, object.id], side: null })
        }
      }
    }
    seen.push(object)
  }
  return found
}

/** Index of the snap point at `p` in the list, or −1. */
export function snapIndex(snaps: readonly SnapPoint[], p: Pt | null): number {
  return p ? snaps.findIndex((s) => samePoint(s.at, p)) : -1
}

/** Number of intersections among the snap points (for "2 neue Schnittpunkte"). */
export function countIntersections(snaps: readonly SnapPoint[]): number {
  return snaps.filter((s) => s.origin.kind === 'intersection').length
}

/**
 * The snap point nearest to a position (e.g. under the pointer) within
 * `maxDistance` cm, leaving out the one at `except` (the start of a segment).
 */
export function nearestSnap(
  snaps: readonly SnapPoint[],
  raw: Pt,
  maxDistance: number,
  except?: Pt,
): SnapPoint | undefined {
  let best: SnapPoint | undefined
  let bestDistance = maxDistance
  for (const s of snaps) {
    if (except && samePoint(s.at, except)) continue
    const d = distanceBetween(s.at, raw)
    if (d <= bestDistance) {
      best = s
      bestDistance = d
    }
  }
  return best
}

/**
 * Longest length on the 0,5-cm raster from `start` in `direction` whose end
 * stays on the sheet (0 if not even 0,5 cm fit).
 */
export function maxLengthOnSheet(start: Pt, direction: number, sheet: Sheet): number {
  const radians = (direction * Math.PI) / 180
  const ux = Math.cos(radians)
  const uy = Math.sin(radians)
  let reach = Infinity
  // Components below 1e-12 are rounding noise of cos/sin (e.g. cos 90°).
  if (ux > 1e-12) reach = Math.min(reach, (sheet.width - start.x) / ux)
  if (ux < -1e-12) reach = Math.min(reach, -start.x / ux)
  if (uy > 1e-12) reach = Math.min(reach, (sheet.height - start.y) / uy)
  if (uy < -1e-12) reach = Math.min(reach, -start.y / uy)
  if (!Number.isFinite(reach) || reach < 0) return 0
  return Math.floor((reach + EPS_LENGTH) / LENGTH_STEP) * LENGTH_STEP
}

/** `length` shortened so that the end stays on the sheet; 0 if there is no room for 0,5 cm. */
export function fitLength(start: Pt, direction: number, length: number, sheet: Sheet): number {
  const longest = maxLengthOnSheet(start, direction, sheet)
  return longest < MIN_LENGTH ? 0 : Math.min(length, longest)
}

/** Direction in whole degrees, in [0, 360). */
export function rasterDirection(direction: number): number {
  return normalizeDegrees(Math.round(direction / DIRECTION_STEP) * DIRECTION_STEP)
}

/**
 * Length and direction for the ruler aimed at `raw` from `start`: rounded to
 * 0,5 cm (at least 0,5 cm) and 1°, shortened to the sheet.
 */
export function rasterSegment(start: Pt, raw: Pt, sheet: Sheet): { length: number; direction: number } {
  const distance = distanceBetween(start, raw)
  const direction = distance < 1e-9 ? 0 : rasterDirection(directionOf(start, raw))
  const length = Math.max(MIN_LENGTH, roundToHalf(distance))
  return { length: fitLength(start, direction, length, sheet), direction }
}

/** Radius on the 0,5-cm raster, from 0,5 to MAX_RADIUS cm. */
export function rasterRadius(distance: number): number {
  return Math.min(MAX_RADIUS, Math.max(MIN_LENGTH, roundToHalf(distance)))
}

/** End of a segment of `length` cm from `start` in `direction`. */
export function segmentEnd(start: Pt, length: number, direction: number): Pt {
  return polarPoint(start, length, direction)
}

/**
 * The part of the line through `p` and `q` on the sheet, from edge to edge;
 * null if it misses the sheet.
 */
export function clipLineToSheet(p: Pt, q: Pt, sheet: Sheet): readonly [Pt, Pt] | null {
  const dx = q.x - p.x
  const dy = q.y - p.y
  if (Math.abs(dx) < 1e-12 && Math.abs(dy) < 1e-12) return null
  return clipParametric(p, dx, dy, -Infinity, Infinity, sheet)
}

/** The part of a ray on the sheet; null if it misses the sheet. */
export function clipRayToSheet(origin: Pt, direction: number, sheet: Sheet): readonly [Pt, Pt] | null {
  const radians = (direction * Math.PI) / 180
  return clipParametric(origin, Math.cos(radians), Math.sin(radians), 0, Infinity, sheet)
}

/** Liang–Barsky clipping of p + t·(dx, dy), t in [lo, hi], to the sheet. */
function clipParametric(p: Pt, dx: number, dy: number, lo: number, hi: number, sheet: Sheet): readonly [Pt, Pt] | null {
  let t0 = lo
  let t1 = hi
  const edges: [number, number][] = [
    [-dx, p.x],
    [dx, sheet.width - p.x],
    [-dy, p.y],
    [dy, sheet.height - p.y],
  ]
  for (const [d, q] of edges) {
    if (Math.abs(d) < 1e-12) {
      if (q < 0) return null
      continue
    }
    const t = q / d
    if (d < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
  }
  if (!(t0 < t1) || !Number.isFinite(t0) || !Number.isFinite(t1)) return null
  return [
    { x: p.x + t0 * dx, y: p.y + t0 * dy },
    { x: p.x + t1 * dx, y: p.y + t1 * dy },
  ]
}
