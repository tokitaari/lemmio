import type { ReactNode } from 'react'
import { drawnPolygon, GEOMETRY_WINDOW, type Point, type ShapeKind, type Vec } from '../math'
import { inWindow, sameGridPoint, type GridPoint, type PlanePosition } from '../plane'
import {
  baseLine,
  givenVertices,
  toGridPoint,
  toPoint,
  type DrawingTask,
} from '../practice/geometryDrawing'
import { vertexLabelDirections } from '../shapes'
import CoordinatePlane, { type PlanePointItem, type PlanePolygonItem } from './plane/CoordinatePlane'

const NAMES = ['A', 'B', 'C', 'D'] as const

const SHAPE_WORD: Readonly<Record<ShapeKind, string>> = {
  triangle: 'Dreieck',
  parallelogram: 'Parallelogramm',
  rhombus: 'Raute',
  trapezoid: 'Trapez',
}

/** Size of the right-angle mark at the foot, in grid units. */
const RIGHT_ANGLE = 0.4

type DrawHeightTask = Extract<DrawingTask, { kind: 'draw-height' }>

interface GeometryGridProps {
  task: DrawingTask
  /** Entry: the point the learner has set. Solution: the learner's wrong point (shown dashed in red). */
  placed: GridPoint | null
  /** `entry`: the grid of the task; `solution`: the model solution with the learner's own figure. */
  mode: 'entry' | 'solution'
  /** Entry: false once the point is final (the right foot) and can no longer be moved. */
  editable?: boolean
  /** A tap on the grid (already the nearest grid point). */
  onPlace?: (tap: GridPoint) => void
  onChange?: (p: GridPoint) => void
  label: string
}

const vec = (p: Point): Vec => [p.x.toNumber(), p.y.toNumber()]

const coordinates = (names: string, vertices: readonly Vec[]) =>
  vertices.map((v, i) => `${names[i] ?? '?'}(${v[0]}|${v[1]})`).join(', ')

function polygonItem(
  id: string,
  shape: string,
  vertices: readonly Vec[],
  extra: Partial<PlanePolygonItem> = {},
): PlanePolygonItem {
  const names = NAMES.slice(0, vertices.length).join('')
  return {
    id,
    points: vertices.map(([x, y]) => ({ x, y })),
    description: `${shape} ${names} mit ${coordinates(names, vertices)}`,
    ...extra,
  }
}

/** Names of the vertices on the outside along the bisector; none for a figure that is not yet a polygon. */
function labelDirections(vertices: readonly Vec[]): readonly (PlanePosition | undefined)[] {
  if (vertices.length < 3) return vertices.map(() => undefined)
  return vertexLabelDirections(vertices).map(([x, y]) => ({ x, y }))
}

/** The foot of the height F away from its vertex: the name stands below or beside the line AB, not on the height. */
function footDirection(task: DrawHeightTask, foot: GridPoint): PlanePosition {
  const top = task.vertices[task.top]
  if (!top) return { x: 1, y: 1 }
  const t = toGridPoint(top)
  return { x: foot.x - t.x, y: foot.y - t.y }
}

/** The vertices as fixed points with their names; `directions` default to those of the polygon of the vertices. */
function vertexPoints(
  vertices: readonly Vec[],
  directions: readonly (PlanePosition | undefined)[] = labelDirections(vertices),
): PlanePointItem[] {
  return vertices.map(([x, y], i) => {
    const labelDirection = directions[i]
    return {
      id: `vertex-${NAMES[i] ?? i}`,
      label: NAMES[i] ?? '?',
      x,
      y,
      ...(labelDirection ? { labelDirection } : {}),
    }
  })
}

/** Where the height reaches the line AB, as an overlay: the dashed height, its right angle and, outside, the extension of AB. */
function heightOverlay(task: DrawHeightTask, foot: GridPoint, toView: (p: PlanePosition) => { x: number; y: number }) {
  const top = task.vertices[task.top]
  const a = task.vertices[task.base[0]]
  const b = task.vertices[task.base[1]]
  if (!top || !a || !b) return null
  const t = toGridPoint(top)
  const near = [toGridPoint(a), toGridPoint(b)].sort(
    (p, q) => Math.hypot(p.x - foot.x, p.y - foot.y) - Math.hypot(q.x - foot.x, q.y - foot.y),
  )[0]
  if (!near) return null
  const unit = (from: GridPoint, to: GridPoint) => {
    const length = Math.hypot(to.x - from.x, to.y - from.y) || 1
    return { x: (to.x - from.x) / length, y: (to.y - from.y) / length }
  }
  const up = unit(foot, t)
  const along = unit(foot, near)
  const corner = [
    { x: foot.x + along.x * RIGHT_ANGLE, y: foot.y + along.y * RIGHT_ANGLE },
    { x: foot.x + (along.x + up.x) * RIGHT_ANGLE, y: foot.y + (along.y + up.y) * RIGHT_ANGLE },
    { x: foot.x + up.x * RIGHT_ANGLE, y: foot.y + up.y * RIGHT_ANGLE },
  ]
  const line = (className: string, from: PlanePosition, to: PlanePosition) => {
    const p = toView(from)
    const q = toView(to)
    return <line className={className} x1={p.x} y1={p.y} x2={q.x} y2={q.y} />
  }
  return (
    <g className="grid-height" aria-hidden="true">
      {task.outside && line('shape-extension', near, foot)}
      {line('shape-height-line', t, foot)}
      <polyline
        className="shape-right-angle"
        points={corner.map((p) => `${toView(p).x},${toView(p).y}`).join(' ')}
      />
    </g>
  )
}

/**
 * The grid of a drawing task, without axes (1 square = 1 cm). Entry: the given
 * vertices and the point to set, movable by pointer, touch and keyboard (F only
 * on the line AB); the drawn figure follows the point. Solution: the figure
 * of the solution filled, the learner's own wrong figure or foot dashed in red.
 */
export default function GeometryGrid({ task, placed, mode, editable = true, onPlace, onChange, label }: GeometryGridProps) {
  const given = givenVertices(task).map(vec)
  const polygons: PlanePolygonItem[] = []
  const points: PlanePointItem[] = []
  let overlay: ((geometry: { toView: (p: PlanePosition) => { x: number; y: number } }) => ReactNode) | undefined

  if (task.kind === 'draw-height') {
    polygons.push(polygonItem('figure', SHAPE_WORD[task.shape], given))
    points.push(...vertexPoints(given))
    const foot = toGridPoint(task.foot)
    if (mode === 'entry') {
      if (placed) {
        const line = baseLine(task)
        points.push({
          id: task.wanted,
          label: task.wanted,
          ...placed,
          tone: 'pink',
          labelDirection: footDirection(task, placed),
          ...(editable ? { drag: line ? { kind: 'on-line' as const, line } : { kind: 'free' as const } } : {}),
        })
      }
      if (placed && !editable) overlay = ({ toView }) => heightOverlay(task, placed, toView)
    } else {
      points.push({ id: task.wanted, label: task.wanted, ...foot, tone: 'pink', labelDirection: footDirection(task, foot) })
      const wrong = placed && !sameGridPoint(placed, foot) ? placed : null
      if (wrong) {
        points.push({ id: 'attempt', label: `dein ${task.wanted}`, ...wrong, tone: 'danger', labelDirection: footDirection(task, wrong) })
      }
      const top = task.vertices[task.top]
      overlay = ({ toView }) => (
        <>
          {heightOverlay(task, foot, toView)}
          {wrong && top && (
            <line
              className="grid-attempt-line"
              x1={toView(toGridPoint(top)).x}
              y1={toView(toGridPoint(top)).y}
              x2={toView(wrong).x}
              y2={toView(wrong).y}
              aria-hidden="true"
            />
          )}
        </>
      )
    }
  } else if (mode === 'entry') {
    const drawn = placed ? drawnPolygon(task, toPoint(placed)).map(vec) : null
    const shown = drawn ?? given
    if (shown.length >= 3) polygons.push(polygonItem('figure', drawn ? SHAPE_WORD[task.shape] : 'Gegebene Ecken', shown))
    const directions = labelDirections(shown)
    points.push(...vertexPoints(given, directions))
    if (drawn && placed) {
      const last = drawn.length - 1
      // Parallelogram: C = B + (D − A) follows the point D.
      const derived = drawn.slice(given.length, last)
      derived.forEach((v, i) => {
        const at = { x: v[0], y: v[1] }
        const direction = directions[given.length + i]
        if (inWindow(GEOMETRY_WINDOW, at)) {
          points.push({
            id: `derived-${i}`,
            label: NAMES[given.length + i] ?? '?',
            ...at,
            tone: 'pink',
            ...(direction ? { labelDirection: direction } : {}),
          })
        }
      })
      const direction = directions[last]
      points.push({
        id: task.wanted,
        label: task.wanted,
        ...placed,
        tone: 'pink',
        ...(direction ? { labelDirection: direction } : {}),
        ...(editable ? { drag: { kind: 'free' as const } } : {}),
      })
    }
  } else {
    const solution = task.solution.map(vec)
    polygons.push(polygonItem('solution', SHAPE_WORD[task.shape], solution))
    points.push(...vertexPoints(solution))
    if (placed) {
      const attempt = drawnPolygon(task, toPoint(placed)).map(vec)
      polygons.push({
        ...polygonItem('attempt', 'Deine Figur', attempt),
        tone: 'danger',
        dashed: true,
        filled: false,
      })
    }
  }

  return (
    <CoordinatePlane
      axes={false}
      window={GEOMETRY_WINDOW}
      label={label}
      polygons={polygons}
      points={points}
      {...(onChange ? { onPointChange: (_id: string, p: GridPoint) => onChange(p) } : {})}
      {...(onPlace ? { onPlace } : {})}
      {...(overlay ? { overlay } : {})}
    />
  )
}
