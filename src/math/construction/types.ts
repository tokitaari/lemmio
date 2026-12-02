import type { Rng } from '../random'
import type { SubtopicId } from '../tasks/types'

/**
 * A point on the construction sheet in cm, y pointing up. Floating point:
 * circle intersections and angles such as 37° are irrational, so all
 * comparisons go through EPS_LENGTH and EPS_ANGLE (see ./geometry).
 */
export interface Pt {
  readonly x: number
  readonly y: number
}

/** Names of angles: α, β, γ at A, B, C; δ for an exterior angle or the fourth angle at two lines. */
export type AngleName = 'α' | 'β' | 'γ' | 'δ'

export type VertexName = 'A' | 'B' | 'C'

/** Sides of a triangle: a = BC, b = CA, c = AB. */
export type SideName = 'a' | 'b' | 'c'

/** Interior angles of a triangle: α at A, β at B, γ at C. */
export type TriangleAngleName = 'α' | 'β' | 'γ'

/** A side or an interior angle of a triangle. */
export type TriangleElement = SideName | TriangleAngleName

/** Given elements of a triangle: lengths in cm, angles in degrees. */
export type TriangleGiven = Readonly<Partial<Record<TriangleElement, number>>>

/** All sides (cm) and interior angles (degrees) of a triangle. */
export type TriangleData = Readonly<Record<TriangleElement, number>>

/**
 * A curve on the sheet, as drawn with ruler, compass or set square.
 * Directions are in degrees, counterclockwise from the positive x-axis.
 * An arc runs counterclockwise from `start` through `sweep` degrees.
 */
export type Curve =
  | { kind: 'line'; point: Pt; direction: number }
  | { kind: 'ray'; origin: Pt; direction: number }
  | { kind: 'segment'; from: Pt; to: Pt }
  | { kind: 'circle'; center: Pt; radius: number }
  | { kind: 'arc'; center: Pt; radius: number; start: number; sweep: number }

/**
 * An angle mark in a figure: the angle at `at` from the ray to `from`
 * counterclockwise to the ray to `to`; `value` in degrees (may be reflex).
 * `given: false` marks the angle asked for ("γ = ?").
 */
export interface AngleMark {
  at: string
  from: string
  to: string
  name: AngleName
  value: number
  given: boolean
}

/**
 * What is drawn at the start of a task (or as a static figure of a
 * calculation): named points in cm, segments between them, segments marked
 * as equally long (`equal`), and angle marks.
 */
export interface ConstructionFigure {
  points: Readonly<Record<string, Pt>>
  segments: readonly (readonly [string, string])[]
  equal: readonly (readonly [string, string])[]
  angles: readonly AngleMark[]
}

/** Something drawn in a step of a worked construction; coordinates of the model solution. */
export type ConstructionAction =
  | { kind: 'segment'; from: Pt; to: Pt }
  | { kind: 'ray'; origin: Pt; direction: number }
  | { kind: 'line'; point: Pt; direction: number }
  | { kind: 'circle'; center: Pt; radius: number }
  | { kind: 'point'; name: string; at: Pt }
  /** An angle at `at` from direction `from` counterclockwise through `sweep` degrees. */
  | { kind: 'angle'; at: Pt; from: number; sweep: number }

/**
 * One line of a worked solution. Calculations have `latex` and no actions;
 * constructions list what is drawn in the step (for figures and animations).
 */
export interface ConstructionStep {
  text: string
  latex?: string
  /** German explanation. */
  note?: string
  actions: readonly ConstructionAction[]
}

/** What an angle calculation (Rechenkette) must compute, e.g. `γ = 180° − α − β = 180° − 50° − 60° = 70°`. */
export interface AngleCalculationKey {
  /** The angle asked for; the quantity in front of the chain. */
  unknown: AngleName
  /** Expected result in whole degrees. */
  value: number
  /** The angles the learner may use, with their values in degrees. */
  given: Readonly<Partial<Record<AngleName, number>>>
  /** Model answer, accepted by `checkAngleCalculation`. */
  answer: string
}

interface TaskBase {
  topic: SubtopicId
  /** Generator variant, e.g. "third-angle"; useful for tests and later statistics. */
  variant: string
  /** Identity of the exercise; used to avoid repetitions. */
  key: string
  /** German instruction in plain text, including the given data. */
  instruction: string
  /** What is drawn at the start (static figure of a calculation, given points on the sheet). */
  figure: ConstructionFigure
  /** Worked solution. */
  steps: readonly ConstructionStep[]
}

/**
 * Exercise about angles and triangle constructions. `kind` says what the
 * learner does:
 * - `angle-calculation`: calculate an angle as a chain (`checkAngleCalculation`)
 * - `measure-angle`: measure the angle at `vertex` from `legs[0]`
 *   counterclockwise to `legs[1]` and type the degrees (`checkAngleValue`)
 * - `draw-angle`: draw the second leg at `vertex` so that it forms `value`
 *   with the leg to `leg` (`checkDrawnAngle`); `solution` is the end of the
 *   leg drawn counterclockwise
 * - `construct-triangle`: construct the triangle from `given`, starting at
 *   `start` (`checkConstructedTriangle`); `solution` is the model position
 *   (base from the start point to the right, third vertex above)
 * - `perpendicular-bisector`: construct the perpendicular bisector of the
 *   segment `ends` (`checkPerpendicularBisector`); `solution` = two points of it
 * - `angle-bisector`: construct the bisector of the angle at `vertex`
 *   between the legs to `legs` (`checkAngleBisector`); `solution` = a point of it
 *
 * Coordinates are in cm on CONSTRUCTION_SHEET.
 */
export type ConstructionTask =
  | (TaskBase & { kind: 'angle-calculation'; calculation: AngleCalculationKey })
  | (TaskBase & {
      kind: 'measure-angle'
      name: AngleName
      vertex: Pt
      legs: readonly [Pt, Pt]
      /** Exact value in whole degrees, 10…350. */
      value: number
    })
  | (TaskBase & {
      kind: 'draw-angle'
      name: AngleName
      vertex: Pt
      /** End of the given leg. */
      leg: Pt
      value: number
      solution: Pt
    })
  | (TaskBase & {
      kind: 'construct-triangle'
      given: TriangleGiven
      triangle: TriangleData
      /** The vertex that is already on the sheet. */
      start: { vertex: VertexName; at: Pt }
      solution: Readonly<Record<VertexName, Pt>>
    })
  | (TaskBase & {
      kind: 'perpendicular-bisector'
      ends: readonly [Pt, Pt]
      solution: readonly [Pt, Pt]
    })
  | (TaskBase & {
      kind: 'angle-bisector'
      vertex: Pt
      legs: readonly [Pt, Pt]
      value: number
      solution: Pt
    })

export type ConstructionTaskKind = ConstructionTask['kind']

export type ConstructionTaskGenerator = (rng: Rng) => ConstructionTask
