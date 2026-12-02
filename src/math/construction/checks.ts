import {
  ccwAngle,
  directionOf,
  distanceToLine,
  EPS_LENGTH,
  innerAngle,
  legAngle,
  midpointOf,
  sameAngle,
  sameLength,
  sameLineDirection,
  samePoint,
} from './geometry'
import { SIDE_NAMES, TRIANGLE_ANGLE_NAMES, triangleFromPoints, VERTEX_NAMES } from './triangle'
import type { Pt, TriangleElement, TriangleGiven, VertexName } from './types'

export type DrawnAngleCheckResult =
  | { kind: 'correct' }
  /** No second leg yet (or it has no length). */
  | { kind: 'missing' }
  /** Final; `measured` = angle between the legs, rounded to 0,1°. */
  | { kind: 'wrong'; measured: number; mistake?: 'other-scale' }

/**
 * Checks a drawn angle: the second leg from `vertex` to `end` must form the
 * angle `value` with the leg to `leg`, on either side (E5: exact up to ε).
 * A reflex angle (e.g. 250°) has the same legs as 360° − value (110°).
 */
export function checkDrawnAngle(
  task: { vertex: Pt; leg: Pt; value: number },
  end: Pt | null | undefined,
): DrawnAngleCheckResult {
  if (!end || samePoint(end, task.vertex)) return { kind: 'missing' }
  const measured = innerAngle(task.vertex, task.leg, end)
  const target = legAngle(task.value)
  if (sameAngle(measured, target)) return { kind: 'correct' }
  const rounded = Math.round(measured * 10) / 10
  const otherScale = target !== 90 && sameAngle(measured, 180 - target)
  return { kind: 'wrong', measured: rounded, ...(otherScale ? { mistake: 'other-scale' as const } : {}) }
}

/** One given element of a triangle compared with the constructed one. */
export interface ElementCheck {
  element: TriangleElement
  expected: number
  /** Value in the constructed triangle (cm or degrees, unrounded). */
  actual: number
  ok: boolean
}

export type TriangleCheckResult =
  | { kind: 'correct' }
  /** Vertices not set yet. */
  | { kind: 'missing'; vertices: VertexName[] }
  /** The vertices lie on a line. */
  | { kind: 'degenerate' }
  /** Final: at least one given element does not match. */
  | { kind: 'wrong'; elements: readonly ElementCheck[] }

/**
 * Checks a constructed triangle at its named vertices (acceptance criterion
 * 4): every given side and angle must match exactly on the grid (up to ε).
 * Position and orientation do not matter, so both intersection points of a
 * construction count; auxiliary lines are not checked.
 */
export function checkConstructedTriangle(
  given: TriangleGiven,
  vertices: Readonly<Partial<Record<VertexName, Pt | null>>>,
): TriangleCheckResult {
  const missing = VERTEX_NAMES.filter((name) => !vertices[name])
  const { A, B, C } = vertices
  if (missing.length > 0 || !A || !B || !C) return { kind: 'missing', vertices: missing }
  const triangle = triangleFromPoints(A, B, C)
  if (!triangle) return { kind: 'degenerate' }
  const elements: ElementCheck[] = []
  for (const element of [...SIDE_NAMES, ...TRIANGLE_ANGLE_NAMES]) {
    const expected = given[element]
    if (expected === undefined) continue
    const actual = triangle[element]
    const isSide = element === 'a' || element === 'b' || element === 'c'
    const ok = isSide ? sameLength(actual, expected) : sameAngle(actual, expected)
    elements.push({ element, expected, actual, ok })
  }
  return elements.every((check) => check.ok) ? { kind: 'correct' } : { kind: 'wrong', elements }
}

export type BisectorCheckResult =
  | { kind: 'correct' }
  /** No line yet, or its two points coincide. */
  | { kind: 'missing' }
  /**
   * Final. Perpendicular bisector: `through` = through the midpoint of the
   * segment, `direction` = perpendicular to it. Angle bisector: `through` =
   * through the vertex, `direction` = along the bisector.
   */
  | { kind: 'wrong'; through: boolean; direction: boolean }

/**
 * Checks a drawn perpendicular bisector of the segment `ends`; the learner's
 * line (or segment, ray) is given by two of its points.
 */
export function checkPerpendicularBisector(
  ends: readonly [Pt, Pt],
  line: readonly [Pt, Pt] | null | undefined,
): BisectorCheckResult {
  if (!line || samePoint(line[0], line[1])) return { kind: 'missing' }
  const direction = directionOf(line[0], line[1])
  const through = distanceToLine(midpointOf(ends[0], ends[1]), line[0], direction) <= EPS_LENGTH
  const perpendicular = sameLineDirection(direction, directionOf(ends[0], ends[1]) + 90)
  return through && perpendicular ? { kind: 'correct' } : { kind: 'wrong', through, direction: perpendicular }
}

/** Direction of the bisector of the angle at `vertex` between the legs to `legs` (pointing into the angle). */
export function bisectorDirection(vertex: Pt, legs: readonly [Pt, Pt]): number {
  const first = directionOf(vertex, legs[0])
  const turn = ccwAngle(first, directionOf(vertex, legs[1]))
  return turn <= 180 ? first + turn / 2 : first - (360 - turn) / 2
}

/**
 * Checks a drawn angle bisector of the angle at `vertex` (smaller than
 * 180°); the learner's line or ray is given by two of its points.
 */
export function checkAngleBisector(
  vertex: Pt,
  legs: readonly [Pt, Pt],
  line: readonly [Pt, Pt] | null | undefined,
): BisectorCheckResult {
  if (!line || samePoint(line[0], line[1])) return { kind: 'missing' }
  const direction = directionOf(line[0], line[1])
  const through = distanceToLine(vertex, line[0], direction) <= EPS_LENGTH
  const along = sameLineDirection(direction, bisectorDirection(vertex, legs))
  return through && along ? { kind: 'correct' } : { kind: 'wrong', through, direction: along }
}
