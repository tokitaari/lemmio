import { drawnObjects, pointNamed, type BoardObject, type BoardState } from '../construction'
import {
  checkAngleBisector,
  checkAngleCalculation,
  checkAngleValue,
  checkConstructedTriangle,
  checkDrawnAngle,
  checkPerpendicularBisector,
  generateConstructionSeries,
  polarPoint,
  samePoint,
  type AngleMistake,
  type ConstructionSubtopicId,
  type ConstructionTask,
  type ElementCheck,
  type FormHint,
  type Pt,
  type Rng,
  type Span,
  type TermErrorInfo,
  type VertexName,
} from '../math'
import { isTaskFinished, type Outcome, type SeriesState } from './session'

/** The series of a practice: ten tasks of the subtopic, constructions included. */
export function generatePracticeSeries(topic: ConstructionSubtopicId, rng: Rng): ConstructionTask[] {
  return generateConstructionSeries(topic, rng)
}

export type TriangleTask = Extract<ConstructionTask, { kind: 'construct-triangle' }>
export type BisectorTask = Extract<ConstructionTask, { kind: 'perpendicular-bisector' | 'angle-bisector' }>
/** A construction on the board: a triangle, a perpendicular bisector or an angle bisector. */
export type BuildTask = TriangleTask | BisectorTask

export function isBuildTask(task: ConstructionTask): task is BuildTask {
  return task.kind === 'construct-triangle' || task.kind === 'perpendicular-bisector' || task.kind === 'angle-bisector'
}

const NEXT_VERTEX: Readonly<Record<VertexName, VertexName>> = { A: 'B', B: 'C', C: 'A' }

/**
 * The names the learner gives on the board, in the order of the model
 * solution: after the start the next vertex, then the third (A → B, C;
 * B → C, A; C → A, B).
 */
export function namesToGive(task: TriangleTask): [VertexName, VertexName] {
  const next = NEXT_VERTEX[task.start.vertex]
  return [next, NEXT_VERTEX[next]]
}

/** A straight line the learner drew: segment, line or ray. */
export type DrawnLine = Extract<BoardObject, { kind: 'segment' | 'line' | 'ray' }>

/** The last segment, line or ray the learner drew (the line that is checked), or null. */
export function lastDrawnLine(state: BoardState): DrawnLine | null {
  const lines = drawnObjects(state).filter(
    (o): o is DrawnLine => o.kind === 'segment' || o.kind === 'line' || o.kind === 'ray',
  )
  return lines.at(-1) ?? null
}

/** Two points of a drawn line, for the checks of the core. */
export function pointsOfLine(line: DrawnLine): readonly [Pt, Pt] {
  if (line.kind === 'segment') return [line.from, line.to]
  if (line.kind === 'line') return line.through
  return [line.origin, polarPoint(line.origin, 1, line.direction)]
}

/** The vertices A, B, C the learner named (or was given); missing ones are null. */
export function namedVertices(state: BoardState): Record<VertexName, Pt | null> {
  return { A: pointNamed(state, 'A') ?? null, B: pointNamed(state, 'B') ?? null, C: pointNamed(state, 'C') ?? null }
}

export type DrawnRay = Extract<BoardObject, { kind: 'ray' }>

/**
 * The second leg of a drawn angle: the last ray the learner drew from the
 * vertex (rays from elsewhere do not count), or null.
 */
export function drawnLeg(state: BoardState, vertex: { x: number; y: number }): DrawnRay | null {
  const rays = drawnObjects(state).filter((o): o is DrawnRay => o.kind === 'ray' && samePoint(o.origin, vertex))
  return rays.at(-1) ?? null
}

/** What the learner sees after a check (or "Lösung anzeigen"). */
export type ConstructionFeedback =
  /** Not final: the chain or the measured value is not readable. */
  | { kind: 'invalid'; error: TermErrorInfo; input: string }
  /** Not final: right value, but not in the required form; `span` points to the part concerned. */
  | { kind: 'form'; hint: FormHint; span?: Span; input: string }
  /** Final: see `checkAngleCalculation`; `at` is the first term that is not the angle asked for. */
  | { kind: 'calculation-wrong'; result: boolean; consistent: boolean; at?: { index: number; span: Span }; input: string }
  /** Final: a wrong measured value; `mistake` explains it if it can. */
  | { kind: 'measure-wrong'; given: number; mistake?: AngleMistake }
  /** Not final: "Prüfen" without a second leg from the vertex. */
  | { kind: 'missing-leg' }
  /** Final: the drawn leg forms `measured` degrees (rounded to 0,1°) with the given leg. */
  | { kind: 'draw-wrong'; measured: number; mistake?: 'other-scale'; leg: DrawnRay }
  /** Not final: "Prüfen" before every vertex of the triangle has its name. */
  | { kind: 'missing-vertices'; vertices: VertexName[] }
  /** Not final: the named vertices lie on a line. */
  | { kind: 'degenerate' }
  /** Final: a given side or angle does not match; `vertices` = the learner's triangle. */
  | { kind: 'triangle-wrong'; elements: readonly ElementCheck[]; vertices: Readonly<Record<VertexName, Pt>> }
  /** Not final: "Prüfen" without a drawn line (perpendicular or angle bisector). */
  | { kind: 'missing-line' }
  /**
   * Final: the last drawn line is not the bisector. Perpendicular bisector:
   * `through` the midpoint, `direction` perpendicular; angle bisector:
   * `through` the vertex, `direction` along the bisector.
   */
  | { kind: 'line-wrong'; through: boolean; direction: boolean; line: DrawnLine }
  /** Final: right. */
  | { kind: 'correct' }
  /** Final: the learner gave up and looked at the solution. */
  | { kind: 'revealed' }

/**
 * One practice series about angles and constructions: a calculation is
 * answered in one chain (`γ = 180° − α − β = 180° − 50° − 60° = 70°`), a
 * measured angle as its degrees, a drawn angle by the last ray from the
 * vertex on the board, a triangle by its named vertices and a perpendicular
 * or angle bisector by the last line drawn. Only readable wrong answers (a
 * wrong leg, triangle or line) finish a task wrong; unreadable input, a form
 * hint, a missing leg, missing names, a flat triangle or a missing line
 * allow another try.
 */
export interface ConstructionSession extends SeriesState {
  tasks: readonly ConstructionTask[]
  feedback: ConstructionFeedback | null
}

export function createConstructionSession(tasks: readonly ConstructionTask[]): ConstructionSession {
  return { tasks, index: 0, outcomes: [], feedback: null }
}

export function currentConstructionTask(session: ConstructionSession): ConstructionTask | undefined {
  return session.tasks[session.index]
}

function finish(session: ConstructionSession, outcome: Outcome, feedback: ConstructionFeedback): ConstructionSession {
  return { ...session, outcomes: [...session.outcomes, outcome], feedback }
}

function hint(session: ConstructionSession, feedback: ConstructionFeedback): ConstructionSession {
  return { ...session, feedback }
}

function open(session: ConstructionSession, kind: ConstructionTask['kind']): ConstructionTask | undefined {
  const task = currentConstructionTask(session)
  return task && task.kind === kind && !isTaskFinished(session) ? task : undefined
}

/** Checks the chain of an angle calculation (`checkAngleCalculation`). */
export function submitAngleCalculation(session: ConstructionSession, input: string): ConstructionSession {
  const task = open(session, 'angle-calculation')
  if (task?.kind !== 'angle-calculation') return session
  const result = checkAngleCalculation(task.calculation, input)
  switch (result.kind) {
    case 'correct':
      return finish(session, 'correct', { kind: 'correct' })
    case 'wrong':
      return finish(session, 'wrong', {
        kind: 'calculation-wrong',
        result: result.result,
        consistent: result.consistent,
        ...(result.at ? { at: result.at } : {}),
        input,
      })
    case 'wrong-form':
      return hint(session, { kind: 'form', hint: result.hint, ...(result.span ? { span: result.span } : {}), input })
    case 'invalid':
      return hint(session, { kind: 'invalid', error: result.error, input })
  }
}

/** Checks a measured angle (`checkAngleValue`): only the degrees, e.g. `47`, `47°` or `α = 47°`. */
export function submitMeasuredAngle(session: ConstructionSession, input: string): ConstructionSession {
  const task = open(session, 'measure-angle')
  if (task?.kind !== 'measure-angle') return session
  const result = checkAngleValue(task, input)
  switch (result.kind) {
    case 'correct':
      return finish(session, 'correct', { kind: 'correct' })
    case 'wrong':
      return finish(session, 'wrong', {
        kind: 'measure-wrong',
        given: result.given,
        ...(result.mistake ? { mistake: result.mistake } : {}),
      })
    case 'wrong-form':
      return hint(session, { kind: 'form', hint: result.hint, ...(result.span ? { span: result.span } : {}), input })
    case 'invalid':
      return hint(session, { kind: 'invalid', error: result.error, input })
  }
}

/** Checks the drawn leg (`checkDrawnAngle`); without a ray from the vertex only a hint. */
export function submitDrawnAngle(session: ConstructionSession, leg: DrawnRay | null): ConstructionSession {
  const task = open(session, 'draw-angle')
  if (task?.kind !== 'draw-angle') return session
  if (!leg) return hint(session, { kind: 'missing-leg' })
  const result = checkDrawnAngle(task, polarPoint(leg.origin, 4, leg.direction))
  switch (result.kind) {
    case 'correct':
      return finish(session, 'correct', { kind: 'correct' })
    case 'missing':
      return hint(session, { kind: 'missing-leg' })
    case 'wrong':
      return finish(session, 'wrong', {
        kind: 'draw-wrong',
        measured: result.measured,
        ...(result.mistake ? { mistake: result.mistake } : {}),
        leg,
      })
  }
}

/**
 * Checks a construction on the board: a triangle at its named vertices
 * (`checkConstructedTriangle`; position, orientation and auxiliary lines do
 * not matter), a perpendicular or angle bisector by the last line drawn.
 */
export function submitConstruction(session: ConstructionSession, state: BoardState): ConstructionSession {
  const task = currentConstructionTask(session)
  if (!task || !isBuildTask(task) || isTaskFinished(session)) return session
  if (task.kind === 'construct-triangle') {
    const vertices = namedVertices(state)
    const result = checkConstructedTriangle(task.given, vertices)
    switch (result.kind) {
      case 'correct':
        return finish(session, 'correct', { kind: 'correct' })
      case 'missing':
        return hint(session, { kind: 'missing-vertices', vertices: result.vertices })
      case 'degenerate':
        return hint(session, { kind: 'degenerate' })
      case 'wrong': {
        const { A, B, C } = vertices
        if (!A || !B || !C) return hint(session, { kind: 'missing-vertices', vertices: [] })
        return finish(session, 'wrong', { kind: 'triangle-wrong', elements: result.elements, vertices: { A, B, C } })
      }
    }
  }
  const line = lastDrawnLine(state)
  if (!line) return hint(session, { kind: 'missing-line' })
  const points = pointsOfLine(line)
  const result =
    task.kind === 'perpendicular-bisector'
      ? checkPerpendicularBisector(task.ends, points)
      : checkAngleBisector(task.vertex, task.legs, points)
  switch (result.kind) {
    case 'correct':
      return finish(session, 'correct', { kind: 'correct' })
    case 'missing':
      return hint(session, { kind: 'missing-line' })
    case 'wrong':
      return finish(session, 'wrong', { kind: 'line-wrong', through: result.through, direction: result.direction, line })
  }
}

/**
 * The learner's own figure for the model solution after a wrong answer: the
 * triangle as three segments between the named vertices, or the last line.
 */
export function attemptOf(feedback: ConstructionFeedback | null): BoardObject[] {
  if (feedback?.kind === 'draw-wrong') return [feedback.leg]
  if (feedback?.kind === 'line-wrong') return [feedback.line]
  if (feedback?.kind !== 'triangle-wrong') return []
  const { A, B, C } = feedback.vertices
  const sides: [string, Pt, Pt][] = [
    ['ab', A, B],
    ['bc', B, C],
    ['ca', C, A],
  ]
  return sides.map(([id, from, to]): BoardObject => ({ id: `attempt-${id}`, kind: 'segment', from, to, given: false }))
}

/** The learner gives up: the task counts as wrong and the model solution is shown. */
export function revealConstructionSolution(session: ConstructionSession): ConstructionSession {
  if (!currentConstructionTask(session) || isTaskFinished(session)) return session
  return finish(session, 'wrong', { kind: 'revealed' })
}

/** Moves on after a finished task; after the last one the series is over. */
export function nextConstructionTask(session: ConstructionSession): ConstructionSession {
  if (!isTaskFinished(session)) return session
  return { ...session, index: session.index + 1, feedback: null }
}
