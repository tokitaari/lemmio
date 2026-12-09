import { drawnObjects, type BoardObject, type BoardState } from '../construction'
import {
  ANGLE_KINDS,
  checkAngleCalculation,
  checkAngleValue,
  checkDrawnAngle,
  generateConstructionSeries,
  polarPoint,
  samePoint,
  type AngleMistake,
  type ConstructionSubtopicId,
  type ConstructionTask,
  type FormHint,
  type Rng,
  type Span,
  type TermErrorInfo,
} from '../math'
import { isTaskFinished, type Outcome, type SeriesState } from './session'

/**
 * The subtopics with a practice so far: angles are calculated, measured and
 * drawn. The constructions (`konstruktion`, `besondere-konstruktionen`)
 * follow with the practice on the construction board.
 */
export const ANGLE_PRACTICE_SUBTOPIC_IDS = [
  'geometrie/winkel-und-dreiecke/winkel-messen',
  'geometrie/winkel-und-dreiecke/winkelsumme',
] as const satisfies readonly ConstructionSubtopicId[]

export type AnglePracticeSubtopicId = (typeof ANGLE_PRACTICE_SUBTOPIC_IDS)[number]

export function isAnglePracticeSubtopic(id: string): id is AnglePracticeSubtopicId {
  return (ANGLE_PRACTICE_SUBTOPIC_IDS as readonly string[]).includes(id)
}

/** The series of a practice: only the kinds the practice can answer yet (ANGLE_KINDS). */
export function generatePracticeSeries(topic: AnglePracticeSubtopicId, rng: Rng): ConstructionTask[] {
  return generateConstructionSeries(topic, rng, { kinds: ANGLE_KINDS })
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
  /** Final: right. */
  | { kind: 'correct' }
  /** Final: the learner gave up and looked at the solution. */
  | { kind: 'revealed' }

/**
 * One practice series about angles: a calculation is answered in one chain
 * (`γ = 180° − α − β = 180° − 50° − 60° = 70°`), a measured angle as its
 * degrees, a drawn angle by the last ray from the vertex on the board. Only
 * readable wrong answers (and a wrong leg) finish a task wrong; unreadable
 * input, a form hint or a missing leg allow another try.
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
