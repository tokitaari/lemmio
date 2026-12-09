import { describe, expect, it } from 'vitest'
import { addToBoard, createBoard, type BoardState } from '../construction'
import {
  ANGLE_KINDS,
  buildDrawAngleTask,
  buildMeasureAngleTask,
  buildSupplementaryTask,
  buildThirdAngleTask,
  createRng,
  pt,
  type ConstructionTask,
} from '../math'
import {
  ANGLE_PRACTICE_SUBTOPIC_IDS,
  createConstructionSession,
  currentConstructionTask,
  drawnLeg,
  generatePracticeSeries,
  isAnglePracticeSubtopic,
  nextConstructionTask,
  revealConstructionSolution,
  submitAngleCalculation,
  submitDrawnAngle,
  submitMeasuredAngle,
  type ConstructionSession,
  type DrawnRay,
} from './constructionSession'
import { isSeriesOver, isTaskFinished } from './session'

function sessionOf(...tasks: ConstructionTask[]): ConstructionSession {
  return createConstructionSession(tasks)
}

function draw(state: BoardState, origin: { x: number; y: number }, direction: number): BoardState {
  const result = addToBoard(state, { kind: 'ray', origin, direction })
  if (result.kind !== 'added') throw new Error(`rejected: ${result.reason}`)
  return result.state
}

function leg(task: ConstructionTask, direction: number): DrawnRay | null {
  if (task.kind !== 'draw-angle') throw new Error('not a drawing task')
  const state = draw(createBoard(task.figure), task.vertex, direction)
  return drawnLeg(state, task.vertex)
}

describe('series', () => {
  it('knows the subtopics with a practice of angles', () => {
    expect(ANGLE_PRACTICE_SUBTOPIC_IDS).toEqual([
      'geometrie/winkel-und-dreiecke/winkel-messen',
      'geometrie/winkel-und-dreiecke/winkelsumme',
    ])
    expect(isAnglePracticeSubtopic('geometrie/winkel-und-dreiecke/winkelsumme')).toBe(true)
    expect(isAnglePracticeSubtopic('geometrie/winkel-und-dreiecke/konstruktion')).toBe(false)
  })

  it.each(ANGLE_PRACTICE_SUBTOPIC_IDS)('%s has ten tasks of the angle kinds', (topic) => {
    const tasks = generatePracticeSeries(topic, createRng(3))
    expect(tasks).toHaveLength(10)
    for (const task of tasks) expect(ANGLE_KINDS).toContain(task.kind)
  })

  it('measures, draws and calculates in the series of winkel-messen', () => {
    const kinds = generatePracticeSeries('geometrie/winkel-und-dreiecke/winkel-messen', createRng(5)).map((t) => t.kind)
    expect(kinds.filter((k) => k === 'measure-angle')).toHaveLength(4)
    expect(kinds.filter((k) => k === 'draw-angle')).toHaveLength(4)
    expect(kinds.filter((k) => k === 'angle-calculation')).toHaveLength(2)
  })
})

describe('angle calculation', () => {
  const task = buildThirdAngleTask({ α: 50, β: 60 })

  it('accepts the chain and finishes right', () => {
    const next = submitAngleCalculation(sessionOf(task), 'γ = 180° − α − β = 180° − 50° − 60° = 70°')
    expect(next.feedback).toEqual({ kind: 'correct' })
    expect(next.outcomes).toEqual(['correct'])
  })

  it('accepts the names written out and without degree signs', () => {
    const next = submitAngleCalculation(sessionOf(task), 'gamma = 180 - alpha - beta = 180 - 50 - 60 = 70')
    expect(next.feedback).toEqual({ kind: 'correct' })
  })

  it('gives a form hint without a calculation and allows another try', () => {
    const next = submitAngleCalculation(sessionOf(task), 'γ = 70°')
    expect(next.feedback?.kind).toBe('form')
    expect(isTaskFinished(next)).toBe(false)
  })

  it('rejects latin letters as unreadable without finishing', () => {
    const next = submitAngleCalculation(sessionOf(task), 'c = 180 - a - b = 70')
    expect(next.feedback?.kind).toBe('invalid')
    expect(isTaskFinished(next)).toBe(false)
  })

  it('finishes wrong at the first wrong term', () => {
    const input = 'γ = 180° − α − β = 180° − 50° − 50° = 80°'
    const next = submitAngleCalculation(sessionOf(task), input)
    expect(next.outcomes).toEqual(['wrong'])
    expect(next.feedback).toMatchObject({ kind: 'calculation-wrong', result: false, consistent: false, input })
    expect(next.feedback?.kind === 'calculation-wrong' && next.feedback.at?.index).toBe(1)
  })

  it('tells a consistent chain with a wrong approach', () => {
    const next = submitAngleCalculation(sessionOf(task), 'γ = 90° − α + β = 90° − 50° + 60° = 100°')
    expect(next.feedback).toMatchObject({ kind: 'calculation-wrong', result: false })
  })

  it('also calculates supplementary angles', () => {
    const next = submitAngleCalculation(sessionOf(buildSupplementaryTask({ α: 65 })), 'β = 180° − α = 180° − 65° = 115°')
    expect(next.feedback).toEqual({ kind: 'correct' })
  })

  it('ignores answers of another kind', () => {
    const session = sessionOf(task)
    expect(submitMeasuredAngle(session, '70')).toBe(session)
    expect(submitDrawnAngle(session, null)).toBe(session)
  })
})

describe('measuring', () => {
  it('accepts the degrees in three ways', () => {
    const task = buildMeasureAngleTask(47, 20)
    for (const input of ['47', '47°', 'α = 47°']) {
      expect(submitMeasuredAngle(sessionOf(task), input).feedback).toEqual({ kind: 'correct' })
    }
  })

  it('explains a reading on the other scale and finishes wrong', () => {
    const next = submitMeasuredAngle(sessionOf(buildMeasureAngleTask(47, 20)), '133')
    expect(next.feedback).toEqual({ kind: 'measure-wrong', given: 133, mistake: 'other-scale' })
    expect(next.outcomes).toEqual(['wrong'])
  })

  it('explains the inner angle of a reflex angle', () => {
    const next = submitMeasuredAngle(sessionOf(buildMeasureAngleTask(250, 30)), '110°')
    expect(next.feedback).toEqual({ kind: 'measure-wrong', given: 110, mistake: 'inner-angle' })
  })

  it('wants only the degrees: a chain is a form hint, not wrong', () => {
    const next = submitMeasuredAngle(sessionOf(buildMeasureAngleTask(250, 30)), 'α = 360° − 110° = 250°')
    expect(next.feedback?.kind).toBe('form')
    expect(isTaskFinished(next)).toBe(false)
  })

  it('wants whole degrees', () => {
    const next = submitMeasuredAngle(sessionOf(buildMeasureAngleTask(47, 20)), '47,5')
    expect(next.feedback).toMatchObject({ kind: 'form', hint: { code: 'whole-degrees' } })
  })

  it('a wrong value without a known mistake', () => {
    const next = submitMeasuredAngle(sessionOf(buildMeasureAngleTask(47, 20)), '50')
    expect(next.feedback).toEqual({ kind: 'measure-wrong', given: 50 })
  })
})

describe('drawing', () => {
  const task = buildDrawAngleTask(130, 10)

  it('takes the last ray from the vertex and ignores rays from elsewhere', () => {
    if (task.kind !== 'draw-angle') throw new Error('not a drawing task')
    let state = createBoard(task.figure)
    expect(drawnLeg(state, task.vertex)).toBeNull()
    state = draw(state, task.vertex, 100)
    state = draw(state, task.vertex, 140)
    state = draw(state, pt(2, 2), 0)
    expect(drawnLeg(state, task.vertex)?.direction).toBe(140)
  })

  it('without a leg only gives a hint', () => {
    const next = submitDrawnAngle(sessionOf(task), null)
    expect(next.feedback).toEqual({ kind: 'missing-leg' })
    expect(isTaskFinished(next)).toBe(false)
  })

  it.each([140, 240])('accepts the leg on either side of SP (direction %s°)', (direction) => {
    expect(submitDrawnAngle(sessionOf(task), leg(task, direction)).feedback).toEqual({ kind: 'correct' })
  })

  it('finishes wrong with the measured angle and the mistake of the other scale', () => {
    const drawn = leg(task, 60)
    const next = submitDrawnAngle(sessionOf(task), drawn)
    expect(next.outcomes).toEqual(['wrong'])
    expect(next.feedback).toEqual({ kind: 'draw-wrong', measured: 50, mistake: 'other-scale', leg: drawn })
  })

  it('draws a reflex angle by the angle between the legs', () => {
    const reflex = buildDrawAngleTask(250, 0)
    expect(submitDrawnAngle(sessionOf(reflex), leg(reflex, 250)).feedback).toEqual({ kind: 'correct' })
    expect(submitDrawnAngle(sessionOf(reflex), leg(reflex, 110)).feedback).toEqual({ kind: 'correct' })
    expect(submitDrawnAngle(sessionOf(reflex), leg(reflex, 70)).feedback).toMatchObject({ kind: 'draw-wrong', measured: 70 })
  })
})

describe('series flow', () => {
  it('reveals, moves on and ends the series', () => {
    let session = sessionOf(buildThirdAngleTask({ α: 50, β: 60 }), buildMeasureAngleTask(47, 20))
    session = revealConstructionSolution(session)
    expect(session.feedback).toEqual({ kind: 'revealed' })
    expect(session.outcomes).toEqual(['wrong'])
    // A finished task takes no more answers.
    expect(submitAngleCalculation(session, 'γ = 180° − α − β = 180° − 50° − 60° = 70°')).toBe(session)
    session = nextConstructionTask(session)
    expect(currentConstructionTask(session)?.kind).toBe('measure-angle')
    expect(session.feedback).toBeNull()
    // Not finished: no next task.
    expect(nextConstructionTask(session)).toBe(session)
    session = nextConstructionTask(submitMeasuredAngle(session, '47'))
    expect(session.outcomes).toEqual(['wrong', 'correct'])
    expect(isSeriesOver(session)).toBe(true)
  })
})
