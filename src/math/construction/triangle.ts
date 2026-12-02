import { distanceBetween, EPS_ANGLE, EPS_LENGTH, innerAngle, polarPoint } from './geometry'
import type {
  Pt,
  SideName,
  TriangleAngleName,
  TriangleData,
  TriangleElement,
  TriangleGiven,
  VertexName,
} from './types'

const RAD = Math.PI / 180

export const SIDE_NAMES: readonly SideName[] = ['a', 'b', 'c']
export const TRIANGLE_ANGLE_NAMES: readonly TriangleAngleName[] = ['α', 'β', 'γ']
export const VERTEX_NAMES: readonly VertexName[] = ['A', 'B', 'C']

/** The angle opposite a side: a ↔ α, b ↔ β, c ↔ γ. */
export const OPPOSITE_ANGLE: Readonly<Record<SideName, TriangleAngleName>> = { a: 'α', b: 'β', c: 'γ' }
export const OPPOSITE_SIDE: Readonly<Record<TriangleAngleName, SideName>> = { α: 'a', β: 'b', γ: 'c' }
export const ANGLE_AT: Readonly<Record<VertexName, TriangleAngleName>> = { A: 'α', B: 'β', C: 'γ' }
export const VERTEX_OF: Readonly<Record<TriangleAngleName, VertexName>> = { α: 'A', β: 'B', γ: 'C' }

/** The next vertex counterclockwise: A → B → C → A. */
export const NEXT_VERTEX: Readonly<Record<VertexName, VertexName>> = { A: 'B', B: 'C', C: 'A' }

/** The side from a vertex to the next one: A → B is c, B → C is a, C → A is b. */
export const SIDE_FROM: Readonly<Record<VertexName, SideName>> = { A: 'c', B: 'a', C: 'b' }

/**
 * Which elements are given (congruence theorems):
 * - `sss`: three sides
 * - `sws`: two sides and the angle between them
 * - `wsw`: a side and the two angles at its ends
 * - `sww`: a side, an angle at one end and the opposite angle (also unique)
 * - `ssw`: two sides and an angle opposite one of them (0, 1 or 2 triangles)
 * - `www`: three angles (shape only, no size)
 */
export type TriangleCase = 'sss' | 'sws' | 'wsw' | 'sww' | 'ssw' | 'www'

export type TriangleSolution =
  | { kind: 'unique'; case: TriangleCase; triangle: TriangleData }
  | { kind: 'ambiguous'; case: 'ssw'; triangles: readonly [TriangleData, TriangleData] }
  | { kind: 'underdetermined'; case: 'www' }
  /**
   * No triangle: `triangle-inequality` (a side is too long), `angle-sum`
   * (angles add up to 180° or more, or not to 180° for three angles),
   * `too-short` (SsW: the side opposite the angle does not reach).
   */
  | { kind: 'impossible'; case: TriangleCase; reason: 'triangle-inequality' | 'angle-sum' | 'too-short' }

function isSide(element: TriangleElement): element is SideName {
  return element === 'a' || element === 'b' || element === 'c'
}

function entries(given: TriangleGiven): [TriangleElement, number][] {
  const out: [TriangleElement, number][] = []
  for (const element of [...SIDE_NAMES, ...TRIANGLE_ANGLE_NAMES]) {
    const value = given[element]
    if (value !== undefined) out.push([element, value])
  }
  return out
}

/**
 * The case of three given elements.
 *
 * @throws RangeError unless exactly three elements are given, lengths are
 * positive and angles lie strictly between 0° and 180°.
 */
export function triangleCase(given: TriangleGiven): TriangleCase {
  const list = entries(given)
  if (list.length !== 3) throw new RangeError(`A triangle needs exactly three elements, got ${list.length}`)
  for (const [element, value] of list) {
    if (!Number.isFinite(value) || value <= 0 || (!isSide(element) && value >= 180)) {
      throw new RangeError(`Invalid value for ${element}: ${value}`)
    }
  }
  const sides = list.filter(([element]) => isSide(element)).map(([element]) => element as SideName)
  const angles = list.filter(([element]) => !isSide(element)).map(([element]) => element as TriangleAngleName)
  if (sides.length === 3) return 'sss'
  if (angles.length === 3) return 'www'
  if (sides.length === 2) {
    const third = SIDE_NAMES.find((side) => !sides.includes(side))
    return third !== undefined && angles[0] === OPPOSITE_ANGLE[third] ? 'sws' : 'ssw'
  }
  const [side] = sides
  return side !== undefined && !angles.includes(OPPOSITE_ANGLE[side]) ? 'wsw' : 'sww'
}

function degrees(radians: number): number {
  return radians / RAD
}

function acosDegrees(value: number): number {
  return degrees(Math.acos(Math.min(1, Math.max(-1, value))))
}

function sin(degreesValue: number): number {
  return Math.sin(degreesValue * RAD)
}

/** Angles from three sides (law of cosines); undefined if they break the triangle inequality. */
function fromSides(a: number, b: number, c: number): TriangleData | undefined {
  if (a >= b + c - EPS_LENGTH || b >= a + c - EPS_LENGTH || c >= a + b - EPS_LENGTH) return undefined
  const α = acosDegrees((b * b + c * c - a * a) / (2 * b * c))
  const β = acosDegrees((a * a + c * c - b * b) / (2 * a * c))
  return { a, b, c, α, β, γ: 180 - α - β }
}

/** All elements from the three angles and one side (law of sines). */
function fromAngles(angles: Readonly<Record<TriangleAngleName, number>>, side: SideName, length: number): TriangleData {
  const k = length / sin(angles[OPPOSITE_ANGLE[side]])
  return { a: k * sin(angles.α), b: k * sin(angles.β), c: k * sin(angles.γ), ...angles }
}

function completeAngles(known: Partial<Record<TriangleAngleName, number>>): Record<TriangleAngleName, number> {
  const sum = (known.α ?? 0) + (known.β ?? 0) + (known.γ ?? 0)
  const missing = 180 - sum
  return { α: known.α ?? missing, β: known.β ?? missing, γ: known.γ ?? missing }
}

/**
 * The triangle(s) with the given elements (exactly three), e.g.
 * `solveTriangle({ c: 6, b: 5, α: 50 })`. Lengths in cm, angles in degrees.
 *
 * @throws RangeError as `triangleCase`.
 */
export function solveTriangle(given: TriangleGiven): TriangleSolution {
  const kind = triangleCase(given)
  const angles: Partial<Record<TriangleAngleName, number>> = {}
  for (const name of TRIANGLE_ANGLE_NAMES) {
    const value = given[name]
    if (value !== undefined) angles[name] = value
  }
  const angleSum = TRIANGLE_ANGLE_NAMES.reduce((sum, name) => sum + (angles[name] ?? 0), 0)

  switch (kind) {
    case 'sss': {
      const triangle = fromSides(given.a ?? 0, given.b ?? 0, given.c ?? 0)
      return triangle
        ? { kind: 'unique', case: kind, triangle }
        : { kind: 'impossible', case: kind, reason: 'triangle-inequality' }
    }
    case 'www':
      return Math.abs(angleSum - 180) <= EPS_ANGLE
        ? { kind: 'underdetermined', case: kind }
        : { kind: 'impossible', case: kind, reason: 'angle-sum' }
    case 'sws': {
      const [angle] = Object.keys(angles) as TriangleAngleName[]
      if (angle === undefined) throw new RangeError('SWS needs an angle')
      const third = OPPOSITE_SIDE[angle]
      const [p, q] = SIDE_NAMES.filter((side) => side !== third).map((side) => given[side] ?? 0) as [number, number]
      const value = angles[angle] ?? 0
      const r = Math.sqrt(p * p + q * q - 2 * p * q * Math.cos(value * RAD))
      const sides = { a: given.a ?? r, b: given.b ?? r, c: given.c ?? r }
      const triangle = fromSides(sides.a, sides.b, sides.c)
      return triangle
        ? { kind: 'unique', case: kind, triangle }
        : { kind: 'impossible', case: kind, reason: 'triangle-inequality' }
    }
    case 'wsw':
    case 'sww': {
      if (angleSum >= 180 - EPS_ANGLE) return { kind: 'impossible', case: kind, reason: 'angle-sum' }
      const side = SIDE_NAMES.find((name) => given[name] !== undefined)
      if (side === undefined) throw new RangeError('WSW needs a side')
      return { kind: 'unique', case: kind, triangle: fromAngles(completeAngles(angles), side, given[side] ?? 0) }
    }
    case 'ssw':
      return solveSsw(given, angles)
  }
}

function solveSsw(given: TriangleGiven, angles: Partial<Record<TriangleAngleName, number>>): TriangleSolution {
  const [angle] = Object.keys(angles) as TriangleAngleName[]
  if (angle === undefined) throw new RangeError('SsW needs an angle')
  const opposite = OPPOSITE_SIDE[angle]
  const p = given[opposite] ?? 0
  const other = SIDE_NAMES.find((side) => side !== opposite && given[side] !== undefined)
  if (other === undefined) throw new RangeError('SsW needs a second side')
  const q = given[other] ?? 0
  const P = angles[angle] ?? 0
  const sinQ = (q * sin(P)) / p
  if (sinQ > 1 + 1e-12) return { kind: 'impossible', case: 'ssw', reason: 'too-short' }
  const first = degrees(Math.asin(Math.min(1, sinQ)))
  const candidates = Math.abs(180 - 2 * first) <= EPS_ANGLE ? [first] : [first, 180 - first]
  const triangles = candidates
    .filter((Q) => P + Q < 180 - EPS_ANGLE)
    .map((Q) => {
      const known: Partial<Record<TriangleAngleName, number>> = {}
      known[angle] = P
      known[OPPOSITE_ANGLE[other]] = Q
      return fromAngles(completeAngles(known), opposite, p)
    })
  const [one, two] = triangles
  if (!one) return { kind: 'impossible', case: 'ssw', reason: 'too-short' }
  if (!two) return { kind: 'unique', case: 'ssw', triangle: one }
  return { kind: 'ambiguous', case: 'ssw', triangles: [one, two] }
}

/** The triangle with these vertices; undefined if they lie on a line (or coincide). */
export function triangleFromPoints(A: Pt, B: Pt, C: Pt): TriangleData | undefined {
  const doubleArea = Math.abs((B.x - A.x) * (C.y - A.y) - (B.y - A.y) * (C.x - A.x))
  const a = distanceBetween(B, C)
  const b = distanceBetween(C, A)
  const c = distanceBetween(A, B)
  // Height on the longest side below ε: degenerate.
  if (doubleArea <= EPS_LENGTH * Math.max(a, b, c)) return undefined
  const α = innerAngle(A, B, C)
  const β = innerAngle(B, C, A)
  return { a, b, c, α, β, γ: 180 - α - β }
}

/** Triangle by its largest angle: spitzwinklig, rechtwinklig or stumpfwinklig. */
export function angleType(triangle: TriangleData): 'acute' | 'right' | 'obtuse' {
  const largest = Math.max(triangle.α, triangle.β, triangle.γ)
  if (Math.abs(largest - 90) <= EPS_ANGLE) return 'right'
  return largest < 90 ? 'acute' : 'obtuse'
}

/** Triangle by its sides: gleichseitig, gleichschenklig or unregelmäßig. */
export function sideType(triangle: TriangleData): 'equilateral' | 'isosceles' | 'scalene' {
  const same = (p: number, q: number) => Math.abs(p - q) <= EPS_LENGTH
  const pairs = [same(triangle.a, triangle.b), same(triangle.b, triangle.c), same(triangle.c, triangle.a)]
  const count = pairs.filter(Boolean).length
  if (count === 3) return 'equilateral'
  return count > 0 ? 'isosceles' : 'scalene'
}

/**
 * Vertices of `triangle` with the vertex `start` at `at`, the side from it
 * to the next vertex (A → B, B → C, C → A) in `direction` (degrees) and the
 * third vertex to the left, i.e. A, B, C counterclockwise.
 */
export function placeTriangle(
  triangle: TriangleData,
  start: VertexName,
  at: Pt,
  direction = 0,
): Record<VertexName, Pt> {
  const second = NEXT_VERTEX[start]
  const third = NEXT_VERTEX[second]
  const placed: Record<VertexName, Pt> = { A: at, B: at, C: at }
  placed[second] = polarPoint(at, triangle[SIDE_FROM[start]], direction)
  placed[third] = polarPoint(at, triangle[SIDE_FROM[third]], direction + triangle[ANGLE_AT[start]])
  return placed
}
