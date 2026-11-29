import { GEOMETRY_WINDOW, point, type GeometryTask, type Point } from '../math'
import { gridPointsOnLine, sameGridPoint, type GridPoint, type PlaneLine } from '../plane'

/** The tasks the learner answers by setting a point in the grid. */
export type DrawingTask = Extract<GeometryTask, { kind: 'draw-height' | 'complete-shape' | 'draw-area' }>

export function isDrawingTask(task: GeometryTask): task is DrawingTask {
  return task.kind === 'draw-height' || task.kind === 'complete-shape' || task.kind === 'draw-area'
}

/** Where a grid point lies for the exact checks of the math core. */
export const toPoint = (p: GridPoint): Point => point(p.x, p.y)

/** A point of a task as a grid point; the points of drawing tasks have integer coordinates. */
export const toGridPoint = (p: Point): GridPoint => ({ x: p.x.toNumber(), y: p.y.toNumber() })

/** The vertices the learner starts with: all of them for the height, the given ones otherwise. */
export function givenVertices(task: DrawingTask): readonly Point[] {
  return task.kind === 'draw-height' ? task.vertices : task.given
}

/** The line through the base of a height: horizontal, vertical, or null for a sloped base (not generated). */
export type BaseAxis = { kind: 'horizontal'; y: number } | { kind: 'vertical'; x: number }

export function baseAxis(task: Extract<DrawingTask, { kind: 'draw-height' }>): BaseAxis | null {
  const a = task.vertices[task.base[0]]
  const b = task.vertices[task.base[1]]
  if (!a || !b) return null
  if (a.y.equals(b.y)) return { kind: 'horizontal', y: a.y.toNumber() }
  if (a.x.equals(b.x)) return { kind: 'vertical', x: a.x.toNumber() }
  return null
}

/** The base axis as a line of the plane, for dragging F on it. */
export function baseLine(task: Extract<DrawingTask, { kind: 'draw-height' }>): PlaneLine | null {
  const axis = baseAxis(task)
  if (!axis) return null
  return axis.kind === 'horizontal' ? { kind: 'function', m: 0, n: axis.y } : { kind: 'vertical', x: axis.x }
}

/**
 * A tap sets the point where the learner tapped; F is bound to the line AB, so
 * the tap is projected onto it (the nearest point of the line).
 */
export function placement(task: DrawingTask, tap: GridPoint): GridPoint {
  if (task.kind !== 'draw-height') return tap
  const axis = baseAxis(task)
  if (!axis) return tap
  return axis.kind === 'horizontal' ? { x: tap.x, y: axis.y } : { x: axis.x, y: tap.y }
}

const CENTRE: GridPoint = { x: (GEOMETRY_WINDOW.x[0] + GEOMETRY_WINDOW.x[1]) / 2, y: (GEOMETRY_WINDOW.y[0] + GEOMETRY_WINDOW.y[1]) / 2 }

const distance = (p: GridPoint) => Math.hypot(p.x - CENTRE.x, p.y - CENTRE.y)

function windowPoints(): GridPoint[] {
  const points: GridPoint[] = []
  for (let x = GEOMETRY_WINDOW.x[0]; x <= GEOMETRY_WINDOW.x[1]; x++) {
    for (let y = GEOMETRY_WINDOW.y[0]; y <= GEOMETRY_WINDOW.y[1]; y++) points.push({ x, y })
  }
  return points
}

/**
 * Where "Punkt setzen" puts the point for keyboard users: the point nearest to
 * the middle of the window (for F on the line AB), but never on a given vertex
 * or on the solution, so the start never gives the answer away.
 */
export function startPoint(task: DrawingTask): GridPoint {
  const solution = task.kind === 'draw-height' ? task.foot : task.solution[task.solution.length - 1]
  const taken = [...givenVertices(task), ...(solution ? [solution] : [])].map(toGridPoint)
  const line = task.kind === 'draw-height' ? baseLine(task) : null
  const candidates = (line ? gridPointsOnLine(line, GEOMETRY_WINDOW) : windowPoints()).sort(
    (p, q) => distance(p) - distance(q) || p.x - q.x || p.y - q.y,
  )
  return candidates.find((p) => !taken.some((t) => sameGridPoint(p, t))) ?? CENTRE
}
