import {
  CONSTRUCTION_SHEET,
  directionOf,
  distanceBetween,
  distanceToLine,
  EPS_LENGTH,
  sameDirection,
  sameLength,
  sameLineDirection,
  samePoint,
  type AngleName,
  type ConstructionFigure,
  type Curve,
  type Pt,
} from '../math'
import { figureAngleSpecs, type AngleTone } from '../shapes'

/** Size of the sheet in cm; the board shows 0 ≤ x ≤ width, 0 ≤ y ≤ height (y pointing up). */
export interface Sheet {
  readonly width: number
  readonly height: number
}

/** The sheet of the construction tasks: 12 × 10 cm (CONSTRUCTION_SHEET). */
export const SHEET: Sheet = CONSTRUCTION_SHEET

/**
 * Something on the sheet. `given` objects come from the task's figure and
 * cannot be undone or cleared. Coordinates in cm, directions in degrees
 * counterclockwise from "to the right".
 *
 * Besides points and curves there are marks without snap points: an `angle`
 * mark (Winkelbogen) at `at` from `from` counterclockwise through `sweep`
 * degrees, given by the figure ("α = 70°", "α = ?") or drawn with the set
 * square together with a ray; and `equal` ticks on segments of the figure.
 */
export type BoardObject =
  | { readonly id: string; readonly kind: 'point'; readonly name: string; readonly at: Pt; readonly given: boolean }
  | { readonly id: string; readonly kind: 'segment'; readonly from: Pt; readonly to: Pt; readonly given: boolean }
  | { readonly id: string; readonly kind: 'line'; readonly through: readonly [Pt, Pt]; readonly given: boolean }
  | { readonly id: string; readonly kind: 'ray'; readonly origin: Pt; readonly direction: number; readonly given: boolean }
  | { readonly id: string; readonly kind: 'circle'; readonly center: Pt; readonly radius: number; readonly given: boolean }
  | {
      readonly id: string
      readonly kind: 'angle'
      readonly at: Pt
      readonly from: number
      readonly sweep: number
      readonly tone: AngleTone
      readonly name?: AngleName
      readonly value?: number
      readonly given: boolean
    }
  | { readonly id: string; readonly kind: 'equal'; readonly segments: readonly (readonly [Pt, Pt])[]; readonly given: boolean }

export type BoardPoint = Extract<BoardObject, { kind: 'point' }>

/** Objects that are curves (not named points, angle marks or equal ticks). */
export type BoardCurve = Exclude<BoardObject, { kind: 'point' | 'angle' | 'equal' }>

/** Marks without snap points. */
export type BoardMark = Extract<BoardObject, { kind: 'angle' | 'equal' }>

/**
 * What a tool is about to add: a segment (ruler), a line through two points,
 * a circle (compass), a ray (set square, with the angle mark `arc` between it
 * and the leg on the zero edge) or a name for a point.
 */
export type Draft =
  | { readonly kind: 'segment'; readonly from: Pt; readonly to: Pt }
  | { readonly kind: 'line'; readonly through: readonly [Pt, Pt] }
  | {
      readonly kind: 'ray'
      readonly origin: Pt
      readonly direction: number
      readonly arc?: { readonly from: number; readonly sweep: number }
    }
  | { readonly kind: 'circle'; readonly center: Pt; readonly radius: number }
  | { readonly kind: 'point'; readonly name: string; readonly at: Pt }

/**
 * State of a construction board: the objects in the order they were drawn
 * (the given ones first) and the earlier object lists for "Rückgängig".
 * Pure data; every change returns a new state.
 */
export interface BoardState {
  readonly sheet: Sheet
  readonly objects: readonly BoardObject[]
  /** Object lists before each change, the latest last. */
  readonly past: readonly (readonly BoardObject[])[]
  /** Counter for the ids of drawn objects. */
  readonly drawn: number
}

/** Largest radius of the compass in cm (about the diagonal of the sheet). */
export const MAX_RADIUS = 15

/** True if `p` lies on the sheet (edges included, up to EPS_LENGTH). */
export function onSheet(p: Pt, sheet: Sheet): boolean {
  return p.x >= -EPS_LENGTH && p.x <= sheet.width + EPS_LENGTH && p.y >= -EPS_LENGTH && p.y <= sheet.height + EPS_LENGTH
}

/**
 * A board with the figure of a task: its named points, the segments between
 * them, its angle marks and equal ticks, all given. Without a figure the
 * sheet is empty.
 */
export function createBoard(figure?: ConstructionFigure, sheet: Sheet = SHEET): BoardState {
  const objects: BoardObject[] = []
  if (figure) {
    for (const [name, at] of Object.entries(figure.points)) {
      objects.push({ id: `given-${name}`, kind: 'point', name, at, given: true })
    }
    for (const [p, q] of figure.segments) {
      const from = figure.points[p]
      const to = figure.points[q]
      if (from && to) objects.push({ id: `given-${p}${q}`, kind: 'segment', from, to, given: true })
    }
    figureAngleSpecs(figure).forEach((spec, i) => {
      objects.push({
        id: `given-angle-${i}`,
        kind: 'angle',
        at: spec.at,
        from: spec.from,
        sweep: spec.sweep,
        tone: spec.tone,
        ...(spec.name ? { name: spec.name } : {}),
        ...(spec.value !== undefined ? { value: spec.value } : {}),
        given: true,
      })
    })
    const equal = figure.equal.flatMap(([p, q]) => {
      const from = figure.points[p]
      const to = figure.points[q]
      return from && to ? [[from, to] as const] : []
    })
    if (equal.length > 0) objects.push({ id: 'given-equal', kind: 'equal', segments: equal, given: true })
  }
  return { sheet, objects, past: [], drawn: 0 }
}

/** The curve of an object for intersections; null for points and marks. */
export function curveOf(object: BoardObject): Curve | null {
  switch (object.kind) {
    case 'point':
    case 'angle':
    case 'equal':
      return null
    case 'segment':
      return { kind: 'segment', from: object.from, to: object.to }
    case 'line':
      return { kind: 'line', point: object.through[0], direction: directionOf(object.through[0], object.through[1]) }
    case 'ray':
      return { kind: 'ray', origin: object.origin, direction: object.direction }
    case 'circle':
      return { kind: 'circle', center: object.center, radius: object.radius }
  }
}

/** Named points, given and named by the learner. */
export function namedPoints(state: BoardState): BoardPoint[] {
  return state.objects.filter((o): o is BoardPoint => o.kind === 'point')
}

/** Name of the named point at `p`, if there is one. */
export function nameAt(state: BoardState, p: Pt): string | undefined {
  return namedPoints(state).find((o) => samePoint(o.at, p))?.name
}

/** Position of the named point `name`. */
export function pointNamed(state: BoardState, name: string): Pt | undefined {
  return namedPoints(state).find((o) => o.name === name)?.at
}

/** What the learner has drawn or named (not the given figure). */
export function drawnObjects(state: BoardState): BoardObject[] {
  return state.objects.filter((o) => !o.given)
}

export function canUndo(state: BoardState): boolean {
  return state.past.length > 0
}

/** Why a draft was not added. */
export type RejectReason = 'degenerate' | 'off-sheet' | 'duplicate' | 'name-taken' | 'point-named'

export type AddResult =
  | { readonly kind: 'added'; readonly state: BoardState; readonly object: BoardObject }
  | { readonly kind: 'rejected'; readonly reason: RejectReason }

function isDuplicate(object: BoardObject, draft: Draft): boolean {
  switch (draft.kind) {
    case 'segment':
      return (
        object.kind === 'segment' &&
        ((samePoint(object.from, draft.from) && samePoint(object.to, draft.to)) ||
          (samePoint(object.from, draft.to) && samePoint(object.to, draft.from)))
      )
    case 'line': {
      if (object.kind !== 'line') return false
      const [p, q] = draft.through
      const direction = directionOf(object.through[0], object.through[1])
      return (
        sameLineDirection(direction, directionOf(p, q)) && distanceToLine(p, object.through[0], direction) <= EPS_LENGTH
      )
    }
    case 'ray':
      return object.kind === 'ray' && samePoint(object.origin, draft.origin) && sameDirection(object.direction, draft.direction)
    case 'circle':
      return object.kind === 'circle' && samePoint(object.center, draft.center) && sameLength(object.radius, draft.radius)
    case 'point':
      return false
  }
}

function problemOf(state: BoardState, draft: Draft): RejectReason | null {
  switch (draft.kind) {
    case 'segment':
      if (samePoint(draft.from, draft.to)) return 'degenerate'
      if (!onSheet(draft.from, state.sheet) || !onSheet(draft.to, state.sheet)) return 'off-sheet'
      break
    case 'line':
      if (samePoint(draft.through[0], draft.through[1])) return 'degenerate'
      break
    case 'ray':
      if (!onSheet(draft.origin, state.sheet)) return 'off-sheet'
      break
    case 'circle':
      if (!(draft.radius >= EPS_LENGTH)) return 'degenerate'
      break
    case 'point':
      if (!onSheet(draft.at, state.sheet)) return 'off-sheet'
      if (pointNamed(state, draft.name)) return 'name-taken'
      if (nameAt(state, draft.at)) return 'point-named'
      break
  }
  return state.objects.some((o) => isDuplicate(o, draft)) ? 'duplicate' : null
}

/**
 * Adds a drawn object (or names a point); rejects degenerate, off-sheet and
 * duplicate ones. A ray with an arc adds the ray and its angle mark in one
 * change (one "Rückgängig" removes both); `object` is the ray.
 */
export function addToBoard(state: BoardState, draft: Draft): AddResult {
  const reason = problemOf(state, draft)
  if (reason) return { kind: 'rejected', reason }
  const id = `drawn-${state.drawn + 1}`
  const object: BoardObject =
    draft.kind === 'point'
      ? { id, kind: 'point', name: draft.name, at: draft.at, given: false }
      : draft.kind === 'segment'
        ? { id, kind: 'segment', from: draft.from, to: draft.to, given: false }
        : draft.kind === 'line'
          ? { id, kind: 'line', through: draft.through, given: false }
          : draft.kind === 'ray'
            ? { id, kind: 'ray', origin: draft.origin, direction: draft.direction, given: false }
            : { id, kind: 'circle', center: draft.center, radius: draft.radius, given: false }
  const added: BoardObject[] = [object]
  if (draft.kind === 'ray' && draft.arc) {
    added.push({ id: `${id}-angle`, kind: 'angle', at: draft.origin, from: draft.arc.from, sweep: draft.arc.sweep, tone: 'drawn', given: false })
  }
  return {
    kind: 'added',
    object,
    state: { ...state, objects: [...state.objects, ...added], past: [...state.past, state.objects], drawn: state.drawn + 1 },
  }
}

/** Takes back the last change; the object that disappears is returned for the announcement. */
export function undoBoard(state: BoardState): { state: BoardState; removed: readonly BoardObject[] } {
  const previous = state.past.at(-1)
  if (!previous) return { state, removed: [] }
  const removed = state.objects.filter((o) => !previous.includes(o))
  return { state: { ...state, objects: previous, past: state.past.slice(0, -1) }, removed }
}

/** Removes everything the learner drew; the given figure stays. Can be undone. */
export function clearBoard(state: BoardState): BoardState {
  if (drawnObjects(state).length === 0) return state
  return { ...state, objects: state.objects.filter((o) => o.given), past: [...state.past, state.objects] }
}

/** Length of a segment in cm. */
export function segmentLength(object: Extract<BoardObject, { kind: 'segment' }>): number {
  return distanceBetween(object.from, object.to)
}
