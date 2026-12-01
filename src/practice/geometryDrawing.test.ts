import { describe, expect, it } from 'vitest'
import {
  buildCompleteShapeTask,
  buildDrawAreaTask,
  buildDrawHeightTask,
  buildAreaTask,
  point,
  type GeometryTask,
} from '../math'
import {
  baseAxis,
  baseLine,
  givenVertices,
  isDrawingTask,
  placement,
  startPoint,
  toGridPoint,
  toPoint,
  type DrawingTask,
} from './geometryDrawing'

function drawing(task: GeometryTask): DrawingTask {
  if (!isDrawingTask(task)) throw new Error(`not a drawing task: ${task.kind}`)
  return task
}

function height(task: GeometryTask) {
  if (task.kind !== 'draw-height') throw new Error(`not a height task: ${task.kind}`)
  return task
}

const horizontal = height(buildDrawHeightTask('triangle', [[1, 2], [7, 2], [3, 6]], 2))
const vertical = height(buildDrawHeightTask('triangle', [[5, 1], [5, 7], [2, 3]], 2))

describe('kinds and points', () => {
  it('knows the drawing tasks', () => {
    expect(isDrawingTask(horizontal)).toBe(true)
    expect(isDrawingTask(buildCompleteShapeTask('parallelogram', [[1, 1], [5, 1], [6, 3], [2, 3]]))).toBe(true)
    expect(isDrawingTask(buildDrawAreaTask('triangle', [[1, 1], [7, 1], [3, 4]]))).toBe(true)
    expect(isDrawingTask(buildAreaTask('triangle', { g: 6, h: 4 }))).toBe(false)
  })

  it('converts between grid points and exact points', () => {
    expect(toPoint({ x: 3, y: -2 })).toEqual(point(3, -2))
    expect(toGridPoint(point(3, 2))).toEqual({ x: 3, y: 2 })
  })

  it('gives all vertices of a height task and the given ones of the others', () => {
    expect(givenVertices(horizontal)).toHaveLength(3)
    expect(givenVertices(drawing(buildDrawAreaTask('triangle', [[1, 1], [7, 1], [3, 4]])))).toHaveLength(2)
    expect(givenVertices(drawing(buildCompleteShapeTask('parallelogram', [[1, 1], [5, 1], [6, 3], [2, 3]])))).toHaveLength(3)
  })
})

describe('the base of a height', () => {
  it('is a horizontal or a vertical line', () => {
    expect(baseAxis(horizontal)).toEqual({ kind: 'horizontal', y: 2 })
    expect(baseAxis(vertical)).toEqual({ kind: 'vertical', x: 5 })
    expect(baseLine(horizontal)).toEqual({ kind: 'function', m: 0, n: 2 })
    expect(baseLine(vertical)).toEqual({ kind: 'vertical', x: 5 })
  })

  it('projects a tap onto the line AB, and leaves the taps of the other tasks alone', () => {
    expect(placement(horizontal, { x: 4, y: 8 })).toEqual({ x: 4, y: 2 })
    expect(placement(vertical, { x: 9, y: 4 })).toEqual({ x: 5, y: 4 })
    const completing = drawing(buildCompleteShapeTask('parallelogram', [[1, 1], [5, 1], [6, 3], [2, 3]]))
    expect(placement(completing, { x: 4, y: 8 })).toEqual({ x: 4, y: 8 })
  })
})

describe('start point for the keyboard', () => {
  it('puts F on the line AB nearest to the middle of the grid', () => {
    expect(startPoint(horizontal)).toEqual({ x: 6, y: 2 })
    expect(startPoint(vertical)).toEqual({ x: 5, y: 5 })
  })

  it('never starts on the foot, a vertex or the solution', () => {
    // The foot (6|2) is the point nearest to the middle of the line.
    const onMiddle = height(buildDrawHeightTask('triangle', [[1, 2], [11, 2], [6, 6]], 2))
    expect(onMiddle.foot).toEqual(point(6, 2))
    expect(startPoint(onMiddle)).toEqual({ x: 5, y: 2 })
    // The solution D(6|5) is the middle of the window.
    const completing = drawing(buildCompleteShapeTask('parallelogram', [[2, 2], [5, 2], [9, 5], [6, 5]]))
    expect(startPoint(completing)).toEqual({ x: 5, y: 5 })
  })

  it('starts in the middle of the window otherwise', () => {
    expect(startPoint(drawing(buildDrawAreaTask('triangle', [[1, 1], [7, 1], [3, 4]])))).toEqual({ x: 6, y: 5 })
  })
})
