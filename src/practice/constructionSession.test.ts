import { describe, expect, it } from 'vitest'
import { addToBoard, createBoard, type BoardState } from '../construction'
import {
  ANGLE_KINDS,
  buildAngleBisectorTask,
  buildDrawAngleTask,
  buildMeasureAngleTask,
  buildPerpendicularBisectorTask,
  buildSupplementaryTask,
  buildThirdAngleTask,
  buildTriangleConstructionTask,
  CONSTRUCTION_SUBTOPIC_IDS,
  createRng,
  polarPoint,
  pt,
  type ConstructionTask,
  type Pt,
} from '../math'
import {
  attemptOf,
  createConstructionSession,
  currentConstructionTask,
  drawnLeg,
  generatePracticeSeries,
  isBuildTask,
  lastDrawnLine,
  namesToGive,
  nextConstructionTask,
  revealConstructionSolution,
  submitAngleCalculation,
  submitConstruction,
  submitDrawnAngle,
  submitMeasuredAngle,
  type ConstructionSession,
  type DrawnRay,
  type TriangleTask,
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

const MEASURE = 'geometrie/winkel-und-dreiecke/winkel-messen'
const ANGLE_SUM = 'geometrie/winkel-und-dreiecke/winkelsumme'
const CONSTRUCTION = 'geometrie/winkel-und-dreiecke/konstruktion'
const SPECIAL = 'geometrie/winkel-und-dreiecke/besondere-konstruktionen'

describe('series', () => {
  it.each(CONSTRUCTION_SUBTOPIC_IDS)('%s has ten tasks', (topic) => {
    expect(generatePracticeSeries(topic, createRng(3))).toHaveLength(10)
  })

  it.each([MEASURE, ANGLE_SUM] as const)('%s has only tasks of the angle kinds', (topic) => {
    for (const task of generatePracticeSeries(topic, createRng(3))) expect(ANGLE_KINDS).toContain(task.kind)
  })

  it('constructs triangles in the series of konstruktion', () => {
    const tasks = generatePracticeSeries(CONSTRUCTION, createRng(4))
    expect(tasks.map((t) => t.kind)).toEqual(Array(10).fill('construct-triangle'))
    expect(tasks.every(isBuildTask)).toBe(true)
  })

  it('constructs triangles and bisectors in the series of besondere-konstruktionen', () => {
    const kinds = generatePracticeSeries(SPECIAL, createRng(4)).map((t) => t.kind)
    expect(kinds.filter((k) => k === 'construct-triangle')).toHaveLength(5)
    expect(kinds.filter((k) => k === 'perpendicular-bisector')).toHaveLength(3)
    expect(kinds.filter((k) => k === 'angle-bisector')).toHaveLength(2)
  })

  it('measures, draws and calculates in the series of winkel-messen', () => {
    const kinds = generatePracticeSeries(MEASURE, createRng(5)).map((t) => t.kind)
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

function triangleTask(given: Parameters<typeof buildTriangleConstructionTask>[0]): TriangleTask {
  const task = buildTriangleConstructionTask(given)
  if (task.kind !== 'construct-triangle') throw new Error('not a triangle')
  return task
}

function add(state: BoardState, draft: Parameters<typeof addToBoard>[1]): BoardState {
  const result = addToBoard(state, draft)
  if (result.kind !== 'added') throw new Error(`rejected: ${result.reason}`)
  return result.state
}

/** The board of a triangle task with the two missing vertices named at the given points. */
function named(task: TriangleTask, points: Partial<Record<'A' | 'B' | 'C', Pt>>): BoardState {
  let state = createBoard(task.figure)
  for (const [name, at] of Object.entries(points)) {
    if (at && name !== task.start.vertex) state = add(state, { kind: 'point', name, at })
  }
  return state
}

/** Mirror image of `p` at the line through `a` and `b`. */
function mirror(p: Pt, a: Pt, b: Pt): Pt {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy)
  const foot = pt(a.x + t * dx, a.y + t * dy)
  return pt(2 * foot.x - p.x, 2 * foot.y - p.y)
}

describe('constructing a triangle', () => {
  const sss = triangleTask({ a: 4, b: 5, c: 6 })

  it('names the vertices in the order of the model solution', () => {
    expect(namesToGive(sss)).toEqual(['B', 'C'])
    const fromB = triangleTask({ a: 5, β: 50, γ: 60 })
    expect(fromB.start.vertex).toBe('B')
    expect(namesToGive(fromB)).toEqual(['C', 'A'])
    const fromC = triangleTask({ a: 4, b: 5, γ: 50 })
    expect(fromC.start.vertex).toBe('C')
    expect(namesToGive(fromC)).toEqual(['A', 'B'])
  })

  it('accepts the triangle at its named vertices; helper lines do not matter', () => {
    let state = named(sss, sss.solution)
    state = add(state, { kind: 'circle', center: sss.solution.A, radius: 5 })
    const next = submitConstruction(sessionOf(sss), state)
    expect(next.feedback).toEqual({ kind: 'correct' })
    expect(next.outcomes).toEqual(['correct'])
  })

  it('accepts the other intersection point (mirrored triangle)', () => {
    // A flat triangle, so that the mirrored vertex stays on the sheet.
    const flat = triangleTask({ a: 3, b: 3.5, c: 4 })
    const { A, B, C } = flat.solution
    const next = submitConstruction(sessionOf(flat), named(flat, { B, C: mirror(C, A, B) }))
    expect(next.feedback).toEqual({ kind: 'correct' })
  })

  it('wants every vertex named and allows another try', () => {
    const next = submitConstruction(sessionOf(sss), named(sss, { B: sss.solution.B }))
    expect(next.feedback).toEqual({ kind: 'missing-vertices', vertices: ['C'] })
    expect(next.outcomes).toEqual([])
  })

  it('rejects vertices on a line without finishing', () => {
    const { A, B } = sss.solution
    const next = submitConstruction(sessionOf(sss), named(sss, { B, C: pt((A.x + B.x) / 2, (A.y + B.y) / 2) }))
    expect(next.feedback).toEqual({ kind: 'degenerate' })
    expect(isTaskFinished(next)).toBe(false)
  })

  it('finishes a wrong triangle with every given element and its own vertices', () => {
    const { B, C } = sss.solution
    const wrongC = pt(C.x + 0.5, C.y)
    const next = submitConstruction(sessionOf(sss), named(sss, { B, C: wrongC }))
    expect(next.outcomes).toEqual(['wrong'])
    const feedback = next.feedback
    if (feedback?.kind !== 'triangle-wrong') throw new Error(`unexpected: ${feedback?.kind}`)
    expect(feedback.elements.map((e) => [e.element, e.ok])).toEqual([
      ['a', false],
      ['b', false],
      ['c', true],
    ])
    expect(feedback.vertices.C).toEqual(wrongC)
    const attempt = attemptOf(feedback)
    expect(attempt.map((o) => o.kind)).toEqual(['segment', 'segment', 'segment'])
  })
})

describe('constructing a bisector', () => {
  const perpendicular = buildPerpendicularBisectorTask(6, 20)
  const angle = buildAngleBisectorTask(70, 15)
  if (perpendicular.kind !== 'perpendicular-bisector' || angle.kind !== 'angle-bisector') throw new Error('unexpected')

  it('accepts the line through the intersections of the circles', () => {
    const [A, B] = perpendicular.ends
    let state = createBoard(perpendicular.figure)
    state = add(state, { kind: 'circle', center: A, radius: 4 })
    state = add(state, { kind: 'circle', center: B, radius: 4 })
    expect(submitConstruction(sessionOf(perpendicular), state).feedback).toEqual({ kind: 'missing-line' })
    state = add(state, { kind: 'line', through: perpendicular.solution })
    expect(submitConstruction(sessionOf(perpendicular), state).feedback).toEqual({ kind: 'correct' })
  })

  it('checks only the last line drawn', () => {
    let state = add(createBoard(perpendicular.figure), { kind: 'line', through: perpendicular.solution })
    state = add(state, { kind: 'segment', from: perpendicular.solution[0], to: perpendicular.ends[0] })
    expect(lastDrawnLine(state)?.kind).toBe('segment')
    const next = submitConstruction(sessionOf(perpendicular), state)
    expect(next.feedback).toMatchObject({ kind: 'line-wrong', through: false, direction: false })
    expect(next.outcomes).toEqual(['wrong'])
  })

  it('tells what is wrong with a perpendicular bisector', () => {
    const state = add(createBoard(perpendicular.figure), { kind: 'line', through: perpendicular.ends })
    const next = submitConstruction(sessionOf(perpendicular), state)
    expect(next.feedback).toMatchObject({ kind: 'line-wrong', through: true, direction: false })
    expect(attemptOf(next.feedback).map((o) => o.kind)).toEqual(['line'])
  })

  it('accepts the angle bisector through S and R', () => {
    const state = add(createBoard(angle.figure), { kind: 'line', through: [angle.vertex, angle.solution] })
    expect(submitConstruction(sessionOf(angle), state).feedback).toEqual({ kind: 'correct' })
  })

  it('tells a line through S that does not halve the angle', () => {
    const off = polarPoint(angle.vertex, 3, 15 + 30)
    const state = add(createBoard(angle.figure), { kind: 'line', through: [angle.vertex, off] })
    expect(submitConstruction(sessionOf(angle), state).feedback).toMatchObject({
      kind: 'line-wrong',
      through: true,
      direction: false,
    })
  })

  it('ignores a board answer for a task of another kind', () => {
    const session = sessionOf(buildThirdAngleTask({ α: 50, β: 60 }))
    expect(submitConstruction(session, createBoard())).toBe(session)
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
