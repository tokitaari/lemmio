import { pick, randInt, type Rng } from '../random'
import { SERIES_LENGTH } from '../tasks'
import type { SubtopicId } from '../tasks/types'
import {
  angleChainToLatex,
  angleChainToText,
  angleTerm,
  angleTermToText,
  degreesTerm,
  degreesText,
  differenceTerm,
  dividedTerm,
  evaluateAngleTerm,
  insertAngles,
  sumTerm,
  timesTerm,
  type AngleTerm,
} from './angleCalculation'
import { ccwAngle, directionOf, midpointOf, polarPoint, pt, roundToHalf } from './geometry'
import {
  angleBisectorSteps,
  cmText,
  drawAngleSteps,
  elementText,
  measureSteps,
  perpendicularBisectorSteps,
  triangleConstructionSteps,
} from './steps'
import {
  ANGLE_AT,
  NEXT_VERTEX,
  placeTriangle,
  SIDE_FROM,
  SIDE_NAMES,
  solveTriangle,
  TRIANGLE_ANGLE_NAMES,
  triangleCase,
  VERTEX_NAMES,
} from './triangle'
import type {
  AngleMark,
  AngleName,
  ConstructionFigure,
  ConstructionTask,
  ConstructionTaskGenerator,
  ConstructionTaskKind,
  Pt,
  TriangleAngleName,
  TriangleData,
  TriangleElement,
  TriangleGiven,
  VertexName,
} from './types'

// `as const` keeps the literal types inside object literals (task.topic, register keys).
const MEASURE = 'geometrie/winkel-und-dreiecke/winkel-messen' as const
const ANGLE_SUM = 'geometrie/winkel-und-dreiecke/winkelsumme' as const
const CONSTRUCTION = 'geometrie/winkel-und-dreiecke/konstruktion' as const
const SPECIAL = 'geometrie/winkel-und-dreiecke/besondere-konstruktionen' as const

/** The sheet of the construction board: 12 × 10 cm, coordinates in cm from the lower left corner. */
export const CONSTRUCTION_SHEET = { width: 12, height: 10 } as const

/** Kinds without constructions (practice I); a series restricted to them skips the construction subtopics. */
export const ANGLE_KINDS: readonly ConstructionTaskKind[] = ['angle-calculation', 'measure-angle', 'draw-angle']

/** Free border of a triangle in its model position (cm). */
const TRIANGLE_MARGIN = 1
/** Free border of the points of the other tasks (cm). */
const FIGURE_MARGIN = 0.5
/** Legs of angles to measure or draw (cm). */
const LEG_LENGTH = 4
/** Legs of the angle to bisect and radius of its arcs (cm). */
const BISECTOR_LEG = 5
const BISECTOR_RADIUS = 3
/** Longest side of the static triangle of a calculation (cm). */
const FIGURE_SIDE = 6
/** Smallest angle of a constructed triangle, so that circles do not just graze. */
const MIN_ANGLE = 15

const ALL_ANGLE_NAMES: readonly AngleName[] = ['α', 'β', 'γ', 'δ']
const TRIANGLE_SEGMENTS: readonly (readonly [string, string])[] = [
  ['A', 'B'],
  ['B', 'C'],
  ['C', 'A'],
]

/** "a, b und c" */
function joinList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

function angleIn(rng: Rng, min: number, max: number, excluded: readonly number[] = []): number {
  for (;;) {
    const value = randInt(rng, min, max)
    if (!excluded.includes(value)) return value
  }
}

/** A length in cm from min to max, whole or ending in ,5 (about one in three). */
function halfLength(rng: Rng, min: number, max: number): number {
  return rng() < 1 / 3 ? randInt(rng, min, max - 1) + 0.5 : randInt(rng, min, max)
}

function onSheet(p: Pt, margin: number): boolean {
  const slack = 1e-9
  return (
    p.x >= margin - slack &&
    p.x <= CONSTRUCTION_SHEET.width - margin + slack &&
    p.y >= margin - slack &&
    p.y <= CONSTRUCTION_SHEET.height - margin + slack
  )
}

/** Shift that centers the points on the sheet, rounded to 0,5 cm (points on the 0,5-cm grid stay on it). */
function centering(points: readonly Pt[]): (p: Pt) => Pt {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  const dx = roundToHalf(CONSTRUCTION_SHEET.width / 2 - (Math.min(...xs) + Math.max(...xs)) / 2)
  const dy = roundToHalf(CONSTRUCTION_SHEET.height / 2 - (Math.min(...ys) + Math.max(...ys)) / 2)
  return (p) => pt(p.x + dx, p.y + dy)
}

function figure(
  points: Readonly<Record<string, Pt>>,
  segments: readonly (readonly [string, string])[] = [],
  angles: readonly AngleMark[] = [],
  equal: readonly (readonly [string, string])[] = [],
): ConstructionFigure {
  return { points, segments, equal, angles }
}

function pointOf(points: Readonly<Record<string, Pt>>, name: string): Pt {
  const found = points[name]
  if (!found) throw new RangeError(`No point ${name}`)
  return found
}

/** Mark of an angle up to 180° at `at` between the rays to `p` and `q`, oriented counterclockwise. */
function mark(
  points: Readonly<Record<string, Pt>>,
  at: string,
  [p, q]: readonly [string, string],
  name: AngleName,
  value: number,
  given: boolean,
): AngleMark {
  const vertex = pointOf(points, at)
  const turn = ccwAngle(directionOf(vertex, pointOf(points, p)), directionOf(vertex, pointOf(points, q)))
  const counterclockwise = turn <= 180
  return { at, from: counterclockwise ? p : q, to: counterclockwise ? q : p, name, value, given }
}

/** The two other vertices of a triangle, for the angle mark at `vertex`. */
const LEGS_AT: Readonly<Record<VertexName, readonly [string, string]>> = { A: ['B', 'C'], B: ['C', 'A'], C: ['A', 'B'] }

const VERTEX_OF_ANGLE: Readonly<Record<TriangleAngleName, VertexName>> = { α: 'A', β: 'B', γ: 'C' }

/** Static triangle of a calculation, true to its angles, longest side FIGURE_SIDE. */
function calculationTriangle(angles: Readonly<Record<TriangleAngleName, number>>): Record<VertexName, Pt> {
  const solved = solveTriangle({ α: angles.α, β: angles.β, c: 1 })
  if (solved.kind !== 'unique') throw new RangeError('No triangle with these angles')
  const t = solved.triangle
  const k = FIGURE_SIDE / Math.max(t.a, t.b, t.c)
  return placeTriangle({ ...t, a: t.a * k, b: t.b * k, c: t.c * k }, 'A', pt(0, 0), 0)
}

function triangleMarks(
  points: Readonly<Record<string, Pt>>,
  angles: Readonly<Record<TriangleAngleName, number>>,
  shown: readonly (readonly [TriangleAngleName, boolean])[],
): AngleMark[] {
  return shown.map(([name, given]) => {
    const vertex = VERTEX_OF_ANGLE[name]
    return mark(points, vertex, LEGS_AT[vertex], name, angles[name], given)
  })
}

interface CalculationParams {
  topic: SubtopicId
  variant: string
  key: string
  instruction: string
  figure: ConstructionFigure
  unknown: AngleName
  given: Readonly<Partial<Record<AngleName, number>>>
  /** Formula with angle names, e.g. `180° − α − β`. */
  formula: AngleTerm
  /** Terms between the inserted formula and the result. */
  between?: readonly AngleTerm[]
  note: string
}

function calculationTask(params: CalculationParams): ConstructionTask {
  const value = evaluateAngleTerm(params.formula, params.given)
  if (!Number.isInteger(value) || value <= 0 || value >= 360) throw new RangeError(`Not a whole angle: ${value}`)
  const all = [params.formula, insertAngles(params.formula, params.given), ...(params.between ?? []), degreesTerm(value)]
  const chain = all.filter((term, i) => {
    const previous = all[i - 1]
    return previous === undefined || angleTermToText(previous) !== angleTermToText(term)
  })
  const answer = angleChainToText(params.unknown, chain)
  return {
    kind: 'angle-calculation',
    topic: params.topic,
    variant: params.variant,
    key: params.key,
    instruction: params.instruction,
    figure: params.figure,
    calculation: { unknown: params.unknown, value, given: params.given, answer },
    steps: [{ text: answer, latex: angleChainToLatex(params.unknown, chain), note: params.note, actions: [] }],
  }
}

/** Known angles, e.g. `angleValues(['α', 50], ['β', 60])`. */
function angleValues(...pairs: readonly (readonly [AngleName, number])[]): Partial<Record<AngleName, number>> {
  const values: Partial<Record<AngleName, number>> = {}
  for (const [name, value] of pairs) values[name] = value
  return values
}

function givenKey(given: Readonly<Partial<Record<AngleName, number>>>): string {
  return ALL_ANGLE_NAMES.filter((name) => given[name] !== undefined)
    .map((name) => `${name} = ${given[name]}`)
    .join(', ')
}

function assertAngle(value: number | undefined, name: string): number {
  if (value === undefined || !Number.isInteger(value) || value <= 0 || value >= 180) {
    throw new RangeError(`Invalid angle ${name}: ${value}`)
  }
  return value
}

/**
 * "Berechne den dritten Winkel", e.g. `buildThirdAngleTask({ α: 50, β: 60 })`
 * → `γ = 180° − α − β = 180° − 50° − 60° = 70°`. With a given angle of 90°
 * the triangle is right-angled.
 *
 * @throws RangeError unless exactly two whole angles with a sum below 180° are given.
 */
export function buildThirdAngleTask(
  given: Readonly<Partial<Record<TriangleAngleName, number>>>,
  variant = 'example',
): ConstructionTask {
  const known = TRIANGLE_ANGLE_NAMES.filter((name) => given[name] !== undefined)
  const unknown = TRIANGLE_ANGLE_NAMES.find((name) => given[name] === undefined)
  const [first, second] = known
  if (known.length !== 2 || !first || !second || !unknown) throw new RangeError('Give exactly two angles')
  const v1 = assertAngle(given[first], first)
  const v2 = assertAngle(given[second], second)
  const angles: Record<TriangleAngleName, number> = { α: 0, β: 0, γ: 0 }
  angles[first] = v1
  angles[second] = v2
  angles[unknown] = 180 - v1 - v2
  if (angles[unknown] <= 0) throw new RangeError('The angles add up to 180° or more')
  const points = calculationTriangle(angles)
  const right = known.find((name) => given[name] === 90)
  const other = known.find((name) => name !== right)
  const instruction =
    right && other
      ? `Das Dreieck ABC ist rechtwinklig mit ${right} = 90°. Außerdem ist ${other} = ${degreesText(given[other] ?? 0)}. Berechne ${unknown}.`
      : `Im Dreieck ABC ist ${first} = ${degreesText(v1)} und ${second} = ${degreesText(v2)}. Berechne ${unknown}.`
  return calculationTask({
    topic: ANGLE_SUM,
    variant,
    key: `third-angle: ${givenKey(given)}`,
    instruction,
    figure: figure(
      points,
      TRIANGLE_SEGMENTS,
      triangleMarks(points, angles, [
        [first, true],
        [second, true],
        [unknown, false],
      ]),
    ),
    unknown,
    given: angleValues([first, v1], [second, v2]),
    formula: differenceTerm(degreesTerm(180), angleTerm(first), angleTerm(second)),
    note: right
      ? 'Die Winkelsumme im Dreieck beträgt 180°; der rechte Winkel hat 90°.'
      : 'Die Winkelsumme im Dreieck beträgt 180°.',
  })
}

/**
 * Isosceles triangle with base c (a = b): from the base angles to the apex
 * (`{ base: 70 }` → γ = 40°) or from the apex to a base angle
 * (`{ apex: 40 }` → α = 70°).
 *
 * @throws RangeError for impossible angles or a base angle that is not whole.
 */
export function buildIsoscelesTask(given: { base: number } | { apex: number }, variant = 'example'): ConstructionTask {
  const base = 'base' in given ? assertAngle(given.base, 'base') : (180 - assertAngle(given.apex, 'apex')) / 2
  const apex = 180 - 2 * base
  if (!Number.isInteger(base) || apex <= 0) throw new RangeError('No isosceles triangle with whole angles')
  const angles = { α: base, β: base, γ: apex }
  const points = calculationTriangle(angles)
  const equal: (readonly [string, string])[] = [
    ['B', 'C'],
    ['C', 'A'],
  ]
  if ('base' in given) {
    return calculationTask({
      topic: ANGLE_SUM,
      variant,
      key: `isosceles: α = β = ${base}`,
      instruction: `Das Dreieck ABC ist gleichschenklig mit a = b. Die Basiswinkel sind α = β = ${degreesText(base)}. Berechne den Winkel γ an der Spitze.`,
      figure: figure(points, TRIANGLE_SEGMENTS, triangleMarks(points, angles, [['α', true], ['β', true], ['γ', false]]), equal),
      unknown: 'γ',
      given: { α: base, β: base },
      formula: differenceTerm(degreesTerm(180), timesTerm(2, angleTerm('α'))),
      between: [differenceTerm(degreesTerm(180), degreesTerm(2 * base))],
      note: 'Im gleichschenkligen Dreieck sind die Basiswinkel gleich groß. Zusammen mit γ ergeben sie 180°.',
    })
  }
  return calculationTask({
    topic: ANGLE_SUM,
    variant,
    key: `isosceles: γ = ${apex}`,
    instruction: `Das Dreieck ABC ist gleichschenklig mit a = b. Der Winkel an der Spitze ist γ = ${degreesText(apex)}. Berechne den Basiswinkel α.`,
    figure: figure(points, TRIANGLE_SEGMENTS, triangleMarks(points, angles, [['α', false], ['γ', true]]), equal),
    unknown: 'α',
    given: { γ: apex },
    formula: dividedTerm(differenceTerm(degreesTerm(180), angleTerm('γ')), 2),
    between: [dividedTerm(degreesTerm(180 - apex), 2)],
    note: 'Die Basiswinkel α und β sind gleich groß und teilen sich den Rest von 180°.',
  })
}

/** Equilateral triangle: `α = 180° : 3 = 60°`. */
export function buildEquilateralAngleTask(unknown: TriangleAngleName = 'α', variant = 'example'): ConstructionTask {
  const angles = { α: 60, β: 60, γ: 60 }
  const points = calculationTriangle(angles)
  return calculationTask({
    topic: ANGLE_SUM,
    variant,
    key: `equilateral: ${unknown}`,
    instruction: `Das Dreieck ABC ist gleichseitig. Berechne den Winkel ${unknown}.`,
    figure: figure(points, TRIANGLE_SEGMENTS, triangleMarks(points, angles, [[unknown, false]]), TRIANGLE_SEGMENTS),
    unknown,
    given: {},
    formula: dividedTerm(degreesTerm(180), 3),
    note: 'Im gleichseitigen Dreieck sind alle drei Winkel gleich groß und ergeben zusammen 180°.',
  })
}

/**
 * Exterior angle δ at C (between the extension of AC beyond C and CB):
 * `{ α, β }` → δ = α + β, or `{ α, δ }` → β = δ − α.
 *
 * @throws RangeError for impossible angles.
 */
export function buildExteriorAngleTask(
  given: { α: number; β: number } | { α: number; δ: number },
  variant = 'example',
): ConstructionTask {
  const alpha = assertAngle(given.α, 'α')
  const beta = 'β' in given ? assertAngle(given.β, 'β') : assertAngle(given.δ, 'δ') - alpha
  const exterior = alpha + beta
  if (beta <= 0 || exterior >= 180) throw new RangeError('No triangle with these angles')
  const angles = { α: alpha, β: beta, γ: 180 - exterior }
  const corners = calculationTriangle(angles)
  const points = { ...corners, D: polarPoint(corners.C, 2.5, directionOf(corners.A, corners.C)) }
  const segments = [...TRIANGLE_SEGMENTS, ['C', 'D'] as const]
  const forward = 'β' in given
  const marks = [
    ...triangleMarks(points, angles, [
      ['α', true],
      ['β', forward],
    ]),
    mark(points, 'C', ['D', 'B'], 'δ', exterior, !forward),
  ]
  const note = 'Der Außenwinkel δ ist so groß wie die beiden Innenwinkel, die nicht an C liegen: δ = α + β.'
  if (forward) {
    return calculationTask({
      topic: ANGLE_SUM,
      variant,
      key: `exterior: α = ${alpha}, β = ${beta}`,
      instruction: `Im Dreieck ABC ist α = ${degreesText(alpha)} und β = ${degreesText(beta)}. δ ist der Außenwinkel bei C. Berechne δ.`,
      figure: figure(points, segments, marks),
      unknown: 'δ',
      given: { α: alpha, β: beta },
      formula: sumTerm(angleTerm('α'), angleTerm('β')),
      note,
    })
  }
  return calculationTask({
    topic: ANGLE_SUM,
    variant,
    key: `exterior: α = ${alpha}, δ = ${exterior}`,
    instruction: `Im Dreieck ABC ist α = ${degreesText(alpha)}. Der Außenwinkel bei C ist δ = ${degreesText(exterior)}. Berechne β.`,
    figure: figure(points, segments, marks),
    unknown: 'β',
    given: { α: alpha, δ: exterior },
    formula: differenceTerm(angleTerm('δ'), angleTerm('α')),
    note: `${note} Also ist β = δ − α.`,
  })
}

/** Nebenwinkel α and β at a line: `{ α: 50 }` → β = 180° − α = 130°. */
export function buildSupplementaryTask(given: { α: number } | { β: number }, variant = 'example'): ConstructionTask {
  const known: AngleName = 'α' in given ? 'α' : 'β'
  const unknown: AngleName = known === 'α' ? 'β' : 'α'
  const value = assertAngle('α' in given ? given.α : given.β, known)
  const alpha = known === 'α' ? value : 180 - value
  const S = pt(0, 0)
  const points = { S, P: pt(4, 0), Q: polarPoint(S, 3.5, alpha), R: pt(-4, 0) }
  const values = { α: alpha, β: 180 - alpha }
  const marks = [
    mark(points, 'S', ['P', 'Q'], 'α', values.α, known === 'α'),
    mark(points, 'S', ['Q', 'R'], 'β', values.β, known === 'β'),
  ]
  return calculationTask({
    topic: MEASURE,
    variant,
    key: `supplementary: ${known} = ${value}`,
    instruction: `α und β sind Nebenwinkel. Es ist ${known} = ${degreesText(value)}. Berechne ${unknown}.`,
    figure: figure(points, [['R', 'P'], ['S', 'Q']], marks),
    unknown,
    given: angleValues([known, value]),
    formula: differenceTerm(degreesTerm(180), angleTerm(known)),
    note: 'Nebenwinkel liegen an einer Geraden nebeneinander und ergänzen sich zu 180°.',
  })
}

/** Scheitelwinkel: α and γ, β and δ lie opposite each other. */
const OPPOSITE_ANGLE_AT_LINES: Readonly<Record<AngleName, AngleName>> = { α: 'γ', β: 'δ', γ: 'α', δ: 'β' }

/**
 * Two lines crossing at S with the angles α, β, γ, δ counterclockwise:
 * from `known` = value to `unknown` (its vertical angle or a neighbour),
 * e.g. `buildVerticalAngleTask('α', 50, 'γ')` → γ = α = 50°.
 *
 * @throws RangeError if `known` and `unknown` are the same or the angle is invalid.
 */
export function buildVerticalAngleTask(
  known: AngleName,
  value: number,
  unknown: AngleName,
  variant = 'example',
): ConstructionTask {
  if (known === unknown) throw new RangeError('Ask for another angle')
  assertAngle(value, known)
  const theta = known === 'α' || known === 'γ' ? value : 180 - value
  const values: Record<AngleName, number> = { α: theta, β: 180 - theta, γ: theta, δ: 180 - theta }
  const S = pt(0, 0)
  const points = {
    S,
    E1: polarPoint(S, 3.5, 0),
    E2: polarPoint(S, 3.5, theta),
    E3: polarPoint(S, 3.5, 180),
    E4: polarPoint(S, 3.5, 180 + theta),
  }
  const legs: Readonly<Record<AngleName, readonly [string, string]>> = {
    α: ['E1', 'E2'],
    β: ['E2', 'E3'],
    γ: ['E3', 'E4'],
    δ: ['E4', 'E1'],
  }
  const opposite = OPPOSITE_ANGLE_AT_LINES[known] === unknown
  return calculationTask({
    topic: MEASURE,
    variant,
    key: `vertical: ${known} = ${value}, ${unknown}`,
    instruction: `Zwei Geraden schneiden sich im Punkt S. Es ist ${known} = ${degreesText(value)}. Berechne ${unknown}.`,
    figure: figure(
      points,
      [
        ['E1', 'E3'],
        ['E2', 'E4'],
      ],
      [mark(points, 'S', legs[known], known, values[known], true), mark(points, 'S', legs[unknown], unknown, values[unknown], false)],
    ),
    unknown,
    given: angleValues([known, value]),
    formula: opposite ? angleTerm(known) : differenceTerm(degreesTerm(180), angleTerm(known)),
    note: opposite ? 'Scheitelwinkel liegen sich gegenüber und sind gleich groß.' : 'Nebenwinkel ergänzen sich zu 180°.',
  })
}

function assertDegrees(value: number, min: number, max: number): void {
  if (!Number.isInteger(value) || value < min || value > max || value === 180) {
    throw new RangeError(`Invalid angle: ${value}`)
  }
}

/**
 * "Miss den Winkel": the angle at `vertex` from the leg in `direction`
 * counterclockwise through `value` degrees (spitz, stumpf or überstumpf).
 */
export function buildMeasureAngleTask(
  value: number,
  direction = 0,
  vertex: Pt = pt(6, 5),
  variant = 'example',
): ConstructionTask {
  assertDegrees(value, 1, 359)
  const P = polarPoint(vertex, LEG_LENGTH, direction)
  const Q = polarPoint(vertex, LEG_LENGTH, direction + value)
  const points = { S: vertex, P, Q }
  const name: AngleName = 'α'
  return {
    kind: 'measure-angle',
    topic: MEASURE,
    variant,
    key: `measure: ${value}°, ${direction}°`,
    instruction: `Miss den Winkel ${name} mit dem Geodreieck und gib ihn in Grad an.`,
    figure: figure(
      points,
      [
        ['S', 'P'],
        ['S', 'Q'],
      ],
      [{ at: 'S', from: 'P', to: 'Q', name, value, given: false }],
    ),
    name,
    vertex,
    legs: [P, Q],
    value,
    steps: measureSteps(name, value, vertex, [P, Q]),
  }
}

/** "Zeichne den Winkel": at S on the leg SP in `direction`, the angle `value` (also überstumpf). */
export function buildDrawAngleTask(
  value: number,
  direction = 0,
  vertex: Pt = pt(6, 5),
  variant = 'example',
): ConstructionTask {
  assertDegrees(value, 1, 359)
  const leg = polarPoint(vertex, LEG_LENGTH, direction)
  const solution = polarPoint(vertex, LEG_LENGTH, direction + value)
  const name: AngleName = 'α'
  const reflex = value > 180 ? ' Der Winkel ist überstumpf.' : ''
  return {
    kind: 'draw-angle',
    topic: MEASURE,
    variant,
    key: `draw: ${value}°, ${direction}°`,
    instruction: `Trage im Punkt S an den Schenkel SP den Winkel ${name} = ${degreesText(value)} an.${reflex}`,
    figure: figure({ S: vertex, P: leg }, [['S', 'P']]),
    name,
    vertex,
    leg,
    value,
    solution,
    steps: drawAngleSteps(name, value, vertex, leg, solution),
  }
}

const ELEMENT_ORDER: readonly TriangleElement[] = [...SIDE_NAMES, ...TRIANGLE_ANGLE_NAMES]

/** The vertex a construction starts at: SSS at A, SWS at the given angle, WSW at the start of the given side. */
function startVertex(given: TriangleGiven): VertexName {
  switch (triangleCase(given)) {
    case 'sss':
      return 'A'
    case 'sws': {
      const angle = TRIANGLE_ANGLE_NAMES.find((name) => given[name] !== undefined)
      if (!angle) throw new RangeError('SWS needs an angle')
      return VERTEX_OF_ANGLE[angle]
    }
    case 'wsw': {
      const side = SIDE_NAMES.find((name) => given[name] !== undefined)
      const vertex = VERTEX_NAMES.find((name) => SIDE_FROM[name] === side)
      if (!vertex) throw new RangeError('WSW needs a side')
      return vertex
    }
    default:
      throw new RangeError('Only SSS, SWS and WSW are constructed')
  }
}

function triangleInstruction(given: TriangleGiven, start: VertexName): string {
  const present = ELEMENT_ORDER.filter((element) => given[element] !== undefined)
  const text = (element: TriangleElement) => elementText(element, given[element] ?? 0)
  const right = TRIANGLE_ANGLE_NAMES.find((name) => given[name] === 90)
  const startText = ` Der Punkt ${start} ist schon eingezeichnet.`
  if (given.a !== undefined && given.a === given.b && given.a === given.c) {
    return `Konstruiere das gleichseitige Dreieck ABC mit der Seitenlänge ${cmText(given.a)}.${startText}`
  }
  if (right) {
    const rest = present.filter((element) => element !== right).map(text)
    return `Konstruiere das rechtwinklige Dreieck ABC mit ${right} = 90°, ${joinList(rest)}.${startText}`
  }
  return `Konstruiere das Dreieck ABC mit ${joinList(present.map(text))}.${startText}`
}

/** The task, or undefined if the triangle in its model position does not fit on the sheet. */
function triangleTask(given: TriangleGiven, variant: string, topic: SubtopicId): ConstructionTask | undefined {
  const solved = solveTriangle(given)
  if (solved.kind !== 'unique') throw new RangeError('The elements do not give exactly one triangle')
  const start = startVertex(given)
  const model = placeTriangle(solved.triangle, start, pt(0, 0), 0)
  const move = centering(VERTEX_NAMES.map((name) => model[name]))
  const solution: Record<VertexName, Pt> = { A: move(model.A), B: move(model.B), C: move(model.C) }
  if (!VERTEX_NAMES.every((name) => onSheet(solution[name], TRIANGLE_MARGIN))) return undefined
  const present = ELEMENT_ORDER.filter((element) => given[element] !== undefined)
  return {
    kind: 'construct-triangle',
    topic,
    variant,
    key: `triangle: ${present.map((element) => `${element} = ${given[element]}`).join(', ')}`,
    instruction: triangleInstruction(given, start),
    figure: figure({ [start]: solution[start] }),
    given,
    triangle: solved.triangle,
    start: { vertex: start, at: solution[start] },
    solution,
    steps: triangleConstructionSteps(given, start, solution),
  }
}

/** Equilateral (a = b = c) and right-angled triangles belong to "Besondere Konstruktionen". */
function triangleTopic(given: TriangleGiven): SubtopicId {
  const equilateral = given.a !== undefined && given.a === given.b && given.a === given.c
  const right = TRIANGLE_ANGLE_NAMES.some((name) => given[name] === 90)
  return equilateral || right ? SPECIAL : CONSTRUCTION
}

/**
 * "Konstruiere das Dreieck" from SSS, SWS or WSW, e.g.
 * `buildTriangleConstructionTask({ c: 6, b: 5, α: 50 })`. The construction
 * starts at A (SSS), at the given angle (SWS) or at the first vertex of the
 * given side counterclockwise (WSW).
 *
 * @throws RangeError for other cases, impossible triangles, or if the
 * triangle does not fit on the sheet.
 */
export function buildTriangleConstructionTask(given: TriangleGiven, variant = 'example'): ConstructionTask {
  const task = triangleTask(given, variant, triangleTopic(given))
  if (!task) throw new RangeError('The triangle does not fit on the sheet')
  return task
}

function perpendicularTask(length: number, direction: number, variant: string): ConstructionTask | undefined {
  const center = pt(CONSTRUCTION_SHEET.width / 2, CONSTRUCTION_SHEET.height / 2)
  const rough = polarPoint(center, length / 2, direction + 180)
  const A = pt(roundToHalf(rough.x), roundToHalf(rough.y))
  const B = polarPoint(A, length, direction)
  const radius = Math.ceil((length / 2 + 1) * 2) / 2
  const middle = midpointOf(A, B)
  const h = Math.sqrt(radius * radius - (length / 2) ** 2)
  const solution = [polarPoint(middle, h, direction + 90), polarPoint(middle, h, direction - 90)] as const
  if (![A, B, ...solution].every((p) => onSheet(p, FIGURE_MARGIN))) return undefined
  return {
    kind: 'perpendicular-bisector',
    topic: SPECIAL,
    variant,
    key: `perpendicular-bisector: ${length} cm, ${direction}°`,
    instruction: `Die Strecke AB ist ${cmText(length)} lang. Konstruiere ihre Mittelsenkrechte.`,
    figure: figure({ A, B }, [['A', 'B']]),
    ends: [A, B],
    solution,
    steps: perpendicularBisectorSteps([A, B], radius, solution),
  }
}

/**
 * "Konstruiere die Mittelsenkrechte" of a segment of `length` cm in `direction`.
 *
 * @throws RangeError if it does not fit on the sheet.
 */
export function buildPerpendicularBisectorTask(length: number, direction = 0, variant = 'example'): ConstructionTask {
  const task = perpendicularTask(length, direction, variant)
  if (!task) throw new RangeError('The construction does not fit on the sheet')
  return task
}

function bisectorTask(value: number, direction: number, variant: string): ConstructionTask | undefined {
  const origin = pt(0, 0)
  const raw = [
    origin,
    polarPoint(origin, BISECTOR_LEG, direction),
    polarPoint(origin, BISECTOR_LEG, direction + value),
    polarPoint(origin, 2 * BISECTOR_RADIUS * Math.cos(((value / 2) * Math.PI) / 180), direction + value / 2),
  ]
  const move = centering(raw)
  const [S, U, V, R] = raw.map(move) as [Pt, Pt, Pt, Pt]
  if (![S, U, V, R].every((p) => onSheet(p, FIGURE_MARGIN))) return undefined
  const points = { S, U, V }
  return {
    kind: 'angle-bisector',
    topic: SPECIAL,
    variant,
    key: `angle-bisector: ${value}°, ${direction}°`,
    instruction: `Konstruiere die Winkelhalbierende des Winkels α = ${degreesText(value)} bei S.`,
    figure: figure(
      points,
      [
        ['S', 'U'],
        ['S', 'V'],
      ],
      [{ at: 'S', from: 'U', to: 'V', name: 'α', value, given: true }],
    ),
    vertex: S,
    legs: [U, V],
    value,
    solution: R,
    steps: angleBisectorSteps(S, [U, V], value, BISECTOR_RADIUS),
  }
}

/**
 * "Konstruiere die Winkelhalbierende" of the angle `value` (below 180°) whose
 * first leg points in `direction`.
 *
 * @throws RangeError for invalid angles or if it does not fit on the sheet.
 */
export function buildAngleBisectorTask(value: number, direction = 0, variant = 'example'): ConstructionTask {
  assertDegrees(value, 1, 179)
  const task = bisectorTask(value, direction, variant)
  if (!task) throw new RangeError('The construction does not fit on the sheet')
  return task
}

// ---------------------------------------------------------------------------
// Random variants

type Builder = (rng: Rng, variant: string) => ConstructionTask | undefined

interface VariantPlan {
  kind: ConstructionTaskKind
  build: Builder
}

/** Vertex of an angle to measure or draw: near the middle, legs stay 0,5 cm inside the sheet. */
function randomVertex(rng: Rng): Pt {
  return pt(pick(rng, [5.5, 6, 6.5]), pick(rng, [4.5, 5, 5.5]))
}

type AngleRange = 'acute' | 'obtuse' | 'reflex' | 'any'

function randomAngle(rng: Rng, range: AngleRange): number {
  switch (range) {
    case 'acute':
      return randInt(rng, 10, 89)
    case 'obtuse':
      return randInt(rng, 91, 170)
    case 'reflex':
      return angleIn(rng, 190, 350, [270])
    case 'any':
      return rng() < 0.5 ? randInt(rng, 10, 89) : randInt(rng, 91, 170)
  }
}

function measureVariant(range: AngleRange): VariantPlan {
  return {
    kind: 'measure-angle',
    build: (rng, variant) =>
      buildMeasureAngleTask(randomAngle(rng, range), randInt(rng, 0, 359), randomVertex(rng), variant),
  }
}

function drawVariant(range: AngleRange): VariantPlan {
  return {
    kind: 'draw-angle',
    build: (rng, variant) => buildDrawAngleTask(randomAngle(rng, range), randInt(rng, 0, 359), randomVertex(rng), variant),
  }
}

function calculation(build: Builder): VariantPlan {
  return { kind: 'angle-calculation', build }
}

function others<T>(items: readonly T[], item: T): T[] {
  return items.filter((other) => other !== item)
}

const supplementary = calculation((rng, variant) => {
  const value = angleIn(rng, 10, 170, [90])
  return buildSupplementaryTask(rng() < 0.5 ? { α: value } : { β: value }, variant)
})

const vertical = calculation((rng, variant) => {
  const known = pick(rng, ALL_ANGLE_NAMES)
  return buildVerticalAngleTask(known, angleIn(rng, 20, 160, [90]), pick(rng, others(ALL_ANGLE_NAMES, known)), variant)
})

const thirdAngle = calculation((rng, variant) => {
  const values = { α: randInt(rng, 15, 130), β: randInt(rng, 15, 130), γ: 0 }
  values.γ = 180 - values.α - values.β
  if (values.γ < 15 || values.γ > 130 || Object.values(values).includes(90)) return undefined
  const unknown = pick(rng, TRIANGLE_ANGLE_NAMES)
  const given: Partial<Record<TriangleAngleName, number>> = {}
  for (const name of others(TRIANGLE_ANGLE_NAMES, unknown)) given[name] = values[name]
  return buildThirdAngleTask(given, variant)
})

const rightAngle = calculation((rng, variant) => {
  const right = pick(rng, TRIANGLE_ANGLE_NAMES)
  const known = pick(rng, others(TRIANGLE_ANGLE_NAMES, right))
  const given: Partial<Record<TriangleAngleName, number>> = {}
  given[right] = 90
  given[known] = randInt(rng, 15, 75)
  return buildThirdAngleTask(given, variant)
})

function randomExterior(rng: Rng): { α: number; β: number } | undefined {
  const α = randInt(rng, 15, 120)
  const β = randInt(rng, 15, 120)
  return α + β >= 40 && α + β <= 160 ? { α, β } : undefined
}

/** Sides around a triangle with at least 1 cm to spare in the triangle inequality. */
function clearlyTriangle(a: number, b: number, c: number): boolean {
  return a + b >= c + 1 && b + c >= a + 1 && c + a >= b + 1
}

function hasSmallAngle(triangle: TriangleData): boolean {
  return Math.min(triangle.α, triangle.β, triangle.γ) < MIN_ANGLE - 1e-9
}

/** A construction task from random elements, or undefined if they do not give a good triangle. */
function construction(given: TriangleGiven, variant: string, topic: SubtopicId): ConstructionTask | undefined {
  const solved = solveTriangle(given)
  if (solved.kind !== 'unique' || hasSmallAngle(solved.triangle)) return undefined
  return triangleTask(given, variant, topic)
}

/** Start vertex: two in three tasks at A with the side c, otherwise at B (side a) or C (side b). */
function randomStart(rng: Rng): VertexName {
  return rng() < 2 / 3 ? 'A' : pick(rng, ['B', 'C'] as const)
}

/** The vertex before `vertex` counterclockwise: A ← B ← C ← A. */
function previousVertex(vertex: VertexName): VertexName {
  return NEXT_VERTEX[NEXT_VERTEX[vertex]]
}

const sss = (rng: Rng, variant: string) => {
  const a = halfLength(rng, 2, 8)
  const b = halfLength(rng, 2, 8)
  const c = halfLength(rng, 2, 8)
  const equal = a === b && b === c
  return clearlyTriangle(a, b, c) && !equal ? construction({ a, b, c }, variant, CONSTRUCTION) : undefined
}

const sws = (rng: Rng, variant: string) => {
  const start = randomStart(rng)
  const angle = ANGLE_AT[start]
  const given: Partial<Record<TriangleElement, number>> = {}
  given[SIDE_FROM[start]] = halfLength(rng, 2, 8)
  given[SIDE_FROM[previousVertex(start)]] = halfLength(rng, 2, 8)
  given[angle] = angleIn(rng, 20, 130, [90])
  return construction(given, variant, CONSTRUCTION)
}

const wsw = (rng: Rng, variant: string) => {
  const start = randomStart(rng)
  const first = angleIn(rng, 20, 110, [90])
  const second = angleIn(rng, 20, 110, [90])
  if (first + second > 150) return undefined
  const given: Partial<Record<TriangleElement, number>> = {}
  given[SIDE_FROM[start]] = halfLength(rng, 3, 8)
  given[ANGLE_AT[start]] = first
  given[ANGLE_AT[NEXT_VERTEX[start]]] = second
  return construction(given, variant, CONSTRUCTION)
}

const equilateral = (rng: Rng, variant: string) => {
  const a = halfLength(rng, 3, 8)
  return construction({ a, b: a, c: a }, variant, SPECIAL)
}

const rightLegs = (rng: Rng, variant: string) =>
  construction({ a: halfLength(rng, 2, 7), b: halfLength(rng, 2, 7), γ: 90 }, variant, SPECIAL)

const rightLegAngle = (rng: Rng, variant: string) => {
  const leg = halfLength(rng, 3, 7)
  const angle = randInt(rng, 20, 70)
  return construction(rng() < 0.5 ? { b: leg, γ: 90, α: angle } : { a: leg, β: angle, γ: 90 }, variant, SPECIAL)
}

interface TopicPlan {
  /** The variants of a series, slot by slot. */
  series: readonly string[]
  variants: Readonly<Record<string, VariantPlan>>
}

type ConstructionTopic = typeof MEASURE | typeof ANGLE_SUM | typeof CONSTRUCTION | typeof SPECIAL

/**
 * Series of 10 (freigegeben in Einheit 5, Sub-Task 1):
 * - winkel-messen: M Z M N Z M S Z M Z (measure, draw, Nebenwinkel, Scheitelwinkel)
 * - winkelsumme: D R G D A S G R D A (third angle, right, isosceles, exterior, equilateral)
 * - konstruktion: SSS SWS WSW, three times, then SSS
 * - besondere-konstruktionen: G R M W R M W G R M (equilateral, right, Mittelsenkrechte, Winkelhalbierende)
 */
const PLANS: Readonly<Record<ConstructionTopic, TopicPlan>> = {
  [MEASURE]: {
    series: [
      'measure-acute',
      'draw-acute',
      'measure-obtuse',
      'supplementary',
      'draw-obtuse',
      'measure-reflex',
      'vertical',
      'draw-any',
      'measure-any',
      'draw-reflex',
    ],
    variants: {
      'measure-acute': measureVariant('acute'),
      'measure-obtuse': measureVariant('obtuse'),
      'measure-reflex': measureVariant('reflex'),
      'measure-any': measureVariant('any'),
      'draw-acute': drawVariant('acute'),
      'draw-obtuse': drawVariant('obtuse'),
      'draw-reflex': drawVariant('reflex'),
      'draw-any': drawVariant('any'),
      supplementary,
      vertical,
    },
  },
  [ANGLE_SUM]: {
    series: [
      'third-angle',
      'right',
      'isosceles-apex',
      'third-angle',
      'exterior',
      'equilateral',
      'isosceles-base',
      'right',
      'third-angle',
      'exterior-reverse',
    ],
    variants: {
      'third-angle': thirdAngle,
      right: rightAngle,
      'isosceles-apex': calculation((rng, variant) => buildIsoscelesTask({ base: angleIn(rng, 20, 85, [60]) }, variant)),
      'isosceles-base': calculation((rng, variant) =>
        buildIsoscelesTask({ apex: 2 * angleIn(rng, 10, 70, [30]) }, variant),
      ),
      equilateral: calculation((rng, variant) => buildEquilateralAngleTask(pick(rng, TRIANGLE_ANGLE_NAMES), variant)),
      exterior: calculation((rng, variant) => {
        const angles = randomExterior(rng)
        return angles && buildExteriorAngleTask(angles, variant)
      }),
      'exterior-reverse': calculation((rng, variant) => {
        const angles = randomExterior(rng)
        return angles && buildExteriorAngleTask({ α: angles.α, δ: angles.α + angles.β }, variant)
      }),
    },
  },
  [CONSTRUCTION]: {
    series: ['sss', 'sws', 'wsw', 'sss', 'sws', 'wsw', 'sss', 'sws', 'wsw', 'sss'],
    variants: {
      sss: { kind: 'construct-triangle', build: sss },
      sws: { kind: 'construct-triangle', build: sws },
      wsw: { kind: 'construct-triangle', build: wsw },
    },
  },
  [SPECIAL]: {
    series: [
      'equilateral',
      'right-legs',
      'perpendicular-bisector',
      'angle-bisector',
      'right-legs',
      'perpendicular-bisector',
      'angle-bisector',
      'equilateral',
      'right-leg-angle',
      'perpendicular-bisector',
    ],
    variants: {
      equilateral: { kind: 'construct-triangle', build: equilateral },
      'right-legs': { kind: 'construct-triangle', build: rightLegs },
      'right-leg-angle': { kind: 'construct-triangle', build: rightLegAngle },
      'perpendicular-bisector': {
        kind: 'perpendicular-bisector',
        build: (rng, variant) => perpendicularTask(halfLength(rng, 3, 8), randInt(rng, 0, 179), variant),
      },
      'angle-bisector': {
        kind: 'angle-bisector',
        build: (rng, variant) => bisectorTask(randInt(rng, 30, 150), randInt(rng, 0, 359), variant),
      },
    },
  },
}

function planOf(topic: SubtopicId): TopicPlan {
  if (!Object.hasOwn(PLANS, topic)) throw new Error(`No construction generator for subtopic "${topic}"`)
  return PLANS[topic as ConstructionTopic]
}

function variantPlan(topic: SubtopicId, variant: string): VariantPlan {
  const plan = planOf(topic).variants[variant]
  if (!plan) throw new Error(`No construction variant "${variant}" for subtopic "${topic}"`)
  return plan
}

function buildVariant(topic: SubtopicId, variant: string, rng: Rng): ConstructionTask {
  const { build } = variantPlan(topic, variant)
  for (;;) {
    const task = build(rng, variant)
    if (task) return task
  }
}

/** A generator that draws a variant of the series at random. */
function generatorFor(topic: ConstructionTopic): ConstructionTaskGenerator {
  return (rng) => buildVariant(topic, pick(rng, PLANS[topic].series), rng)
}

/**
 * Generators of the topic "Winkel und Dreiecke", the fifth register next to
 * the term, equation, function and geometry generators: the answers are
 * angle calculations with α–δ, measured and drawn angles, and constructions
 * on the construction board, checked in floating point with ε.
 */
export const constructionGenerators = {
  [MEASURE]: generatorFor(MEASURE),
  [ANGLE_SUM]: generatorFor(ANGLE_SUM),
  [CONSTRUCTION]: generatorFor(CONSTRUCTION),
  [SPECIAL]: generatorFor(SPECIAL),
} as const satisfies Record<SubtopicId, ConstructionTaskGenerator>

/** All subtopics that have a construction generator. */
export const CONSTRUCTION_SUBTOPIC_IDS = Object.keys(constructionGenerators) as (keyof typeof constructionGenerators)[]

const MAX_ATTEMPTS = 200

/** Generates a task whose key is not in `exclude` (see `generateTask`). */
export function generateConstructionTask(topic: SubtopicId, rng: Rng, exclude: Iterable<string> = []): ConstructionTask {
  const excluded = new Set(exclude)
  planOf(topic)
  const generate: ConstructionTaskGenerator = constructionGenerators[topic as ConstructionTopic]
  let task = generate(rng)
  for (let i = 1; i < MAX_ATTEMPTS && excluded.has(task.key); i++) task = generate(rng)
  return task
}

export interface ConstructionSeriesOptions {
  /**
   * Allowed kinds (e.g. ANGLE_KINDS until the construction practice exists);
   * slots of other kinds are replaced by the allowed slots of the same series
   * in turn. A subtopic without allowed slots has an empty series.
   */
  kinds?: readonly ConstructionTaskKind[]
}

/** The variants of a series slot by slot, after applying `kinds`. */
export function constructionSeriesVariants(topic: SubtopicId, options: ConstructionSeriesOptions = {}): string[] {
  const { series, variants } = planOf(topic)
  const allowed = options.kinds
  if (!allowed) return [...series]
  const isAllowed = (variant: string) => {
    const plan = variants[variant]
    return plan !== undefined && allowed.includes(plan.kind)
  }
  const replacements = series.filter(isAllowed)
  if (replacements.length === 0) return []
  let next = 0
  return series.map((variant) => (isAllowed(variant) ? variant : (replacements[next++ % replacements.length] ?? variant)))
}

/** A series of 10 tasks without repetitions, with a fixed composition per subtopic (see PLANS). */
export function generateConstructionSeries(
  topic: SubtopicId,
  rng: Rng,
  options: ConstructionSeriesOptions = {},
): ConstructionTask[] {
  const tasks: ConstructionTask[] = []
  for (const variant of constructionSeriesVariants(topic, options)) {
    const keys = new Set(tasks.map((task) => task.key))
    let task = buildVariant(topic, variant, rng)
    for (let i = 1; i < MAX_ATTEMPTS && keys.has(task.key); i++) task = buildVariant(topic, variant, rng)
    tasks.push(task)
  }
  return tasks
}

/** Length of a series; the same as for the other subtopics. */
export const CONSTRUCTION_SERIES_LENGTH = SERIES_LENGTH
