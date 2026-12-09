import {
  buildAngleBisectorTask,
  buildPerpendicularBisectorTask,
  buildTriangleConstructionTask,
  curveContains,
  intersectCurves,
  normalizeDegrees,
  polarPoint,
  sameDirection,
  samePoint,
  triangleCase,
  type AngleName,
  type ConstructionAction,
  type ConstructionTask,
  type Pt,
  type TriangleElement,
} from '../math'
import {
  boardMarks,
  clipLineToSheet,
  clipRayToSheet,
  createBoard,
  curveOf,
  lengthText,
  onSheet,
  SHEET,
  type BoardObject,
  type BoardState,
  type Sheet,
} from '../construction'
import type { AngleMarkLayout } from '../shapes'
import type { ConstructionStepsSpec, ConstructionStepsWidget } from './types'

/**
 * Logic of the `construction-steps` widget: a worked construction shown step
 * by step on the sheet of the construction board. The steps are those of the
 * math core (`task.steps` of `buildTriangleConstructionTask`,
 * `buildPerpendicularBisectorTask`, `buildAngleBisectorTask`), the same the
 * practice shows as its worked solution. Each frame is the board after that
 * many steps (a `BoardState`, so the angle labels are placed like on the
 * board), plus what only the current step shows: the radius of a new circle
 * with "r = 5 cm" and the set square at an angle being drawn. A second
 * intersection of two circles that is not used (the other solution of SSS)
 * is marked with a small "×". The view is
 * src/components/cards/ConstructionStepsView.tsx.
 */

/** Allowed lengths of the segment of a perpendicular bisector (cm, whole or ,5). */
export const STEPS_BISECTOR_LENGTH: readonly [number, number] = [3, 8]
/** Allowed angles of an angle bisector (whole degrees). */
export const STEPS_ANGLE_RANGE: readonly [number, number] = [30, 150]
/** The radius hint stays this far inside the sheet (cm). */
const HINT_MARGIN = 0.6
/** Distance of the radius label from the middle of the radius (cm). */
const HINT_LABEL = 0.4
/** Directions tried for the radius hint, in this order (degrees). */
const HINT_DIRECTIONS = [60, 120, 30, 150, 300, 240, 0, 180, 90, 270]

const ELEMENTS: readonly TriangleElement[] = ['a', 'b', 'c', 'α', 'β', 'γ']
const ANGLE_AT_VERTEX: Readonly<Record<string, AngleName>> = { A: 'α', B: 'β', C: 'γ' }

/** The radius of a circle drawn in the current step, with its label. */
export interface RadiusHint {
  id: string
  center: Pt
  end: Pt
  /** Centre of the label "r = 5 cm". */
  label: Pt
  text: string
}

/** The set square at an angle being drawn (see SetSquareShape). */
export interface StepsSquare {
  center: Pt
  rotation: number
  /** Outer value at the free leg. */
  mark: number
}

/** An unused second intersection of two circles, drawn as a small "×". */
export interface StepsCross {
  id: string
  at: Pt
}

export interface StepsFrame {
  /** Everything on the sheet after this step. */
  state: BoardState
  /** Ids of the objects (and crosses) drawn in this step, in drawing order. */
  fresh: readonly string[]
  crosses: readonly StepsCross[]
  /** Angle marks with labels, laid out as on the board. */
  marks: readonly AngleMarkLayout[]
  radii: readonly RadiusHint[]
  square: StepsSquare | null
  /** Frame 0: the task; then the text of the step. */
  caption: string
  note?: string
}

export interface ConstructionStepsModel {
  task: ConstructionTask
  sheet: Sheet
  /** Frame 0 is the start figure, then one frame per step. */
  frames: readonly StepsFrame[]
}

const isHalf = (v: number) => Number.isFinite(v) && Number.isInteger(v * 2)

/** The task of the math core behind the widget; throws RangeError like the builders. */
export function constructionStepsTask(spec: ConstructionStepsSpec): ConstructionTask {
  switch (spec.kind) {
    case 'triangle':
      return buildTriangleConstructionTask(spec.given, 'card')
    case 'perpendicular-bisector':
      return buildPerpendicularBisectorTask(spec.length, spec.direction ?? 0, 'card')
    case 'angle-bisector':
      return buildAngleBisectorTask(spec.value, spec.direction ?? 0, 'card')
  }
}

function directionProblem(at: string, direction: number | undefined): string[] {
  if (direction === undefined) return []
  return Number.isInteger(direction) && direction >= 0 && direction < 360
    ? []
    : [`${at}: direction must be whole degrees within 0…359`]
}

/** Problems of the widget data (empty if fine); English, like the other widgets. */
export function constructionStepsProblems(widget: ConstructionStepsWidget): string[] {
  const at = 'construction-steps'
  const spec = widget.construction as ConstructionStepsSpec | undefined
  if (!spec) return [`${at}: missing construction`]
  const problems: string[] = []
  switch (spec.kind) {
    case 'triangle': {
      const keys = Object.keys(spec.given)
      const unknown = keys.filter((key) => !(ELEMENTS as readonly string[]).includes(key))
      if (unknown.length > 0) return [`${at}: unknown elements ${unknown.join(', ')} (allowed: a, b, c, α, β, γ)`]
      if (keys.length !== 3) return [`${at}: a triangle needs exactly three elements`]
      for (const element of ELEMENTS) {
        const value = spec.given[element]
        if (value === undefined) continue
        const side = element === 'a' || element === 'b' || element === 'c'
        if (side && (!isHalf(value) || value <= 0)) problems.push(`${at}: ${element} must be a length in cm, whole or ,5`)
        if (!side && (!Number.isInteger(value) || value <= 0 || value >= 180)) {
          problems.push(`${at}: ${element} must be whole degrees within 1…179`)
        }
      }
      if (problems.length > 0) return problems
      const kind = triangleCase(spec.given)
      if (kind !== 'sss' && kind !== 'sws' && kind !== 'wsw') {
        return [`${at}: only SSS, SWS and WSW are constructed (got ${kind.toUpperCase()})`]
      }
      break
    }
    case 'perpendicular-bisector': {
      const [low, high] = STEPS_BISECTOR_LENGTH
      if (!isHalf(spec.length) || spec.length < low || spec.length > high) {
        problems.push(`${at}: length must be whole or ,5 within ${low}…${high} cm`)
      }
      problems.push(...directionProblem(at, spec.direction))
      break
    }
    case 'angle-bisector': {
      const [low, high] = STEPS_ANGLE_RANGE
      if (!Number.isInteger(spec.value) || spec.value < low || spec.value > high) {
        problems.push(`${at}: value must be whole degrees within ${low}…${high}`)
      }
      problems.push(...directionProblem(at, spec.direction))
      break
    }
    default:
      return [`${at}: unknown construction "${String((spec as { kind?: unknown }).kind)}"`]
  }
  if (problems.length > 0) return problems
  try {
    constructionStepsTask(spec)
  } catch (error) {
    return [`${at}: ${error instanceof Error ? error.message : String(error)}`]
  }
  return []
}

/** Ends of a segment, line or ray on the sheet (lines and rays cut at its edge); null for other objects. */
export function objectEnds(object: BoardObject, sheet: Sheet): readonly [Pt, Pt] | null {
  switch (object.kind) {
    case 'segment':
      return [object.from, object.to]
    case 'line':
      return clipLineToSheet(object.through[0], object.through[1], sheet)
    case 'ray':
      return clipRayToSheet(object.origin, object.direction, sheet)
    default:
      return null
  }
}

function inside(p: Pt, sheet: Sheet, margin: number): boolean {
  return p.x >= margin && p.x <= sheet.width - margin && p.y >= margin && p.y <= sheet.height - margin
}

/** The radius of a circle drawn as a hint, in the first direction where it and its label stay on the sheet. */
export function radiusHint(id: string, center: Pt, radius: number, sheet: Sheet): RadiusHint {
  const place = (direction: number) => {
    const end = polarPoint(center, radius, direction)
    const middle = polarPoint(center, radius / 2, direction)
    const label = polarPoint(middle, HINT_LABEL, direction + 90)
    return { end, label }
  }
  const found =
    HINT_DIRECTIONS.map(place).find(({ end, label }) => inside(end, sheet, HINT_MARGIN) && inside(label, sheet, HINT_MARGIN)) ??
    place(HINT_DIRECTIONS[0] ?? 60)
  return { id, center, end: found.end, label: found.label, text: `r = ${lengthText(radius)}` }
}

/**
 * The set square for an angle action of a step: centre on the vertex, zero
 * edge on the leg that is already there, the scale on the side of the
 * angle. The free leg is the ray drawn in the same step; if it starts the
 * angle (clockwise construction), the zero edge lies on the other leg.
 */
export function squareFor(action: Extract<ConstructionAction, { kind: 'angle' }>, actions: readonly ConstructionAction[]): StepsSquare {
  const ray = actions.find(
    (a): a is Extract<ConstructionAction, { kind: 'ray' }> => a.kind === 'ray' && samePoint(a.origin, action.at),
  )
  const free = ray?.direction ?? action.from + action.sweep
  const rotation = sameDirection(free, action.from) ? normalizeDegrees(action.from + action.sweep - 180) : normalizeDegrees(action.from)
  return { center: action.at, rotation, mark: normalizeDegrees(free - rotation) }
}

/** Name of an angle drawn at a vertex of the triangle (α at A …), for its label. */
function angleNameAt(task: ConstructionTask, at: Pt): AngleName | undefined {
  if (task.kind !== 'construct-triangle') return undefined
  const vertex = Object.entries(task.solution).find(([, p]) => samePoint(p, at))?.[0]
  return vertex ? ANGLE_AT_VERTEX[vertex] : undefined
}

type Circle = Extract<BoardObject, { kind: 'circle' }>

/**
 * The other intersection of the last two circles through a new point, if it
 * is on the sheet and nothing else is there (no named point, no point of
 * the same step, no cross yet).
 */
function secondIntersection(objects: readonly BoardObject[], at: Pt, stepPoints: readonly Pt[], crosses: readonly StepsCross[], sheet: Sheet): Pt | null {
  const circles = objects.filter((o): o is Circle => {
    if (o.kind !== 'circle') return false
    const curve = curveOf(o)
    return curve !== null && curveContains(curve, at)
  })
  const [first, second] = circles.slice(-2)
  if (!first || !second) return null
  const a = curveOf(first)
  const b = curveOf(second)
  if (!a || !b) return null
  const taken = [
    ...objects.flatMap((o) => (o.kind === 'point' ? [o.at] : [])),
    ...stepPoints,
    ...crosses.map((c) => c.at),
  ]
  return intersectCurves(a, b).find((p) => !samePoint(p, at) && onSheet(p, sheet) && !taken.some((q) => samePoint(p, q))) ?? null
}

const stateOf = (objects: readonly BoardObject[], sheet: Sheet): BoardState => ({ sheet, objects: [...objects], past: [], drawn: 0 })

export function buildConstructionSteps(widget: ConstructionStepsWidget): ConstructionStepsModel {
  return buildConstructionStepsOf(constructionStepsTask(widget.construction))
}

/**
 * The frames of any task of the construction register: its figure, then one
 * frame per step of its worked solution (for a measured or drawn angle the
 * step with the angle mark, for a calculation only the figure). The last
 * frame is the finished construction, as the worked examples show it.
 */
export function buildConstructionStepsOf(task: ConstructionTask): ConstructionStepsModel {
  const sheet = SHEET
  const objects: BoardObject[] = [...createBoard(task.figure, sheet).objects]
  const crosses: StepsCross[] = []
  const start = stateOf(objects, sheet)
  const frames: StepsFrame[] = [
    { state: start, fresh: [], crosses: [], marks: boardMarks(start).marks, radii: [], square: null, caption: task.instruction },
  ]

  task.steps.forEach((step, k) => {
    const fresh: string[] = []
    const radii: RadiusHint[] = []
    let square: StepsSquare | null = null
    const stepPoints = step.actions.flatMap((a) => (a.kind === 'point' ? [a.at] : []))
    step.actions.forEach((action, i) => {
      const id = `step${k + 1}-${i}`
      switch (action.kind) {
        case 'segment':
          objects.push({ id, kind: 'segment', from: action.from, to: action.to, given: false })
          break
        case 'ray':
          objects.push({ id, kind: 'ray', origin: action.origin, direction: action.direction, given: false })
          break
        case 'line':
          objects.push({ id, kind: 'line', through: [action.point, polarPoint(action.point, 1, action.direction)], given: false })
          break
        case 'circle':
          objects.push({ id, kind: 'circle', center: action.center, radius: action.radius, given: false })
          radii.push(radiusHint(`${id}-radius`, action.center, action.radius, sheet))
          break
        case 'point': {
          // The start point of a triangle is given already.
          if (objects.some((o) => o.kind === 'point' && o.name === action.name)) return
          objects.push({ id, kind: 'point', name: action.name, at: action.at, given: false })
          const other = secondIntersection(objects, action.at, stepPoints, crosses, sheet)
          if (other) {
            crosses.push({ id: `${id}-cross`, at: other })
            fresh.push(id, `${id}-cross`)
            return
          }
          break
        }
        case 'angle': {
          const name = angleNameAt(task, action.at)
          objects.push({
            id,
            kind: 'angle',
            at: action.at,
            from: action.from,
            sweep: action.sweep,
            tone: name ? 'given' : 'drawn',
            ...(name ? { name, value: Math.round(action.sweep) } : {}),
            given: false,
          })
          square = squareFor(action, step.actions)
          break
        }
      }
      fresh.push(id)
    })
    const state = stateOf(objects, sheet)
    frames.push({
      state,
      fresh,
      crosses: [...crosses],
      marks: boardMarks(state).marks,
      radii,
      square,
      caption: step.text,
      ...(step.note ? { note: step.note } : {}),
    })
  })

  return { task, sheet, frames }
}

export function constructionStepsTotal(model: ConstructionStepsModel): number {
  return model.frames.length - 1
}

export function constructionStepsFrame(model: ConstructionStepsModel, index: number): StepsFrame {
  const frame = model.frames[Math.max(0, Math.min(model.frames.length - 1, index))]
  if (!frame) throw new RangeError('A construction-steps model always has frames')
  return frame
}

/** Text of the live region: "Schritt 2 von 5: Zeichne um A einen Kreis … " plus the note. */
export function describeConstructionStep(model: ConstructionStepsModel, index: number): string {
  if (index <= 0) return ''
  const frame = constructionStepsFrame(model, index)
  const text = `Schritt ${index} von ${constructionStepsTotal(model)}: ${frame.caption}`
  return frame.note ? `${text} ${frame.note}` : text
}

/** Accessible name of the sheet. */
export function describeConstructionSheet(model: ConstructionStepsModel): string {
  return `Konstruktionsblatt, ${model.sheet.width} mal ${model.sheet.height} cm`
}
