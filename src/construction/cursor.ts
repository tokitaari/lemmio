import { distanceBetween, directionOf, normalizeDegrees, sameDirection, samePoint, type Pt } from '../math'
import { MAX_RADIUS, nameAt, type BoardState, type Draft } from './board'
import {
  DIRECTION_PAGE,
  DIRECTION_STEP,
  fitLength,
  LENGTH_STEP,
  maxLengthOnSheet,
  MIN_LENGTH,
  nearestSnap,
  RADIUS_PAGE,
  rasterDirection,
  rasterRadius,
  rasterSegment,
  segmentEnd,
  snapIndex,
  type SnapPoint,
} from './snap'
import {
  alignments,
  crossingAt,
  crossings,
  firstMark,
  firstRotation,
  legsAt,
  markToward,
  NO_CROSSING_TEXT,
  NO_LEG_TEXT,
  placedText,
  PUT_AWAY_TEXT,
  rotationToward,
  SCALE_END_TEXT,
  squareDraft,
  type SetSquareMode,
} from './setSquare'
import { cursorText, lengthText, snapText } from './texts'

/**
 * Tools of the board: the ruler draws a segment, `line` a line through two
 * points, the compass a circle, the set square (Geodreieck) measures angles
 * and draws rays at an angle, `name` gives a snap point the next free name.
 */
export type BoardTool = 'ruler' | 'line' | 'compass' | 'set-square' | 'name'

export const BOARD_TOOLS: readonly BoardTool[] = ['ruler', 'line', 'compass', 'set-square', 'name']

/**
 * Where the learner is in drawing with a tool:
 * - `choose`: picking a snap point (`at`, null before the first key or tap)
 * - `ruler`: the segment starts at `start`; its end is `target` (a snap
 *   point) or, without target, `length` cm in `direction`
 *   (length 0: no room on the sheet in that direction)
 * - `line`: the line goes through `start` and the snap point `target`
 * - `compass`: circle around `center` with `radius`
 * - `align`: the set square lies with its centre on `center` and is being
 *   turned (`rotation`: direction of the outer 0°, see ./setSquare)
 * - `placed`: the set square lies still; `mark` (outer value 0 … 180) is
 *   where it reads or draws
 */
export type BoardCursor =
  | { readonly step: 'choose'; readonly at: Pt | null }
  | { readonly step: 'ruler'; readonly start: Pt; readonly length: number; readonly direction: number; readonly target: Pt | null }
  | { readonly step: 'line'; readonly start: Pt; readonly target: Pt | null }
  | { readonly step: 'compass'; readonly center: Pt; readonly radius: number }
  | { readonly step: 'align'; readonly center: Pt; readonly rotation: number }
  | { readonly step: 'placed'; readonly center: Pt; readonly rotation: number; readonly mark: number }

export const START_CURSOR: BoardCursor = { step: 'choose', at: null }

/** First length of the ruler and first radius of the compass, in cm. */
export const FIRST_LENGTH = 1

/** Keys the board reacts to (see `boardKey`). */
export type BoardKey = 'left' | 'right' | 'up' | 'down' | 'page-up' | 'page-down' | 'home' | 'end' | 'enter' | 'escape'

/** Maps `KeyboardEvent.key` to a board key; Enter and the space bar both confirm. */
export function boardKey(key: string): BoardKey | undefined {
  switch (key) {
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    case 'PageUp':
      return 'page-up'
    case 'PageDown':
      return 'page-down'
    case 'Home':
      return 'home'
    case 'End':
      return 'end'
    case 'Enter':
    case ' ':
      return 'enter'
    case 'Escape':
      return 'escape'
    default:
      return undefined
  }
}

/** End of the ruler's segment: the target, or the raster end; null without room. */
export function rulerEnd(cursor: Extract<BoardCursor, { step: 'ruler' }>): Pt | null {
  if (cursor.target) return cursor.target
  return cursor.length > 0 ? segmentEnd(cursor.start, cursor.length, cursor.direction) : null
}

/**
 * What Enter (or letting go) would draw now; null if nothing (yet). The set
 * square draws only when placed and needs the board for the angle mark.
 */
export function cursorDraft(cursor: BoardCursor, state?: BoardState): Draft | null {
  switch (cursor.step) {
    case 'choose':
    case 'align':
      return null
    case 'placed':
      return state ? squareDraft(state, cursor.center, cursor.rotation, cursor.mark) : null
    case 'ruler': {
      const end = rulerEnd(cursor)
      return end ? { kind: 'segment', from: cursor.start, to: end } : null
    }
    case 'line':
      return cursor.target ? { kind: 'line', through: [cursor.start, cursor.target] } : null
    case 'compass':
      return { kind: 'circle', center: cursor.center, radius: cursor.radius }
  }
}

/** The point the cursor is at or starts from (for the focus ring). */
export function cursorAnchor(cursor: BoardCursor): Pt | null {
  switch (cursor.step) {
    case 'choose':
      return cursor.at
    case 'ruler':
    case 'line':
      return cursor.start
    case 'compass':
    case 'align':
    case 'placed':
      return cursor.center
  }
}

/** Snap points other than `start`, for choosing the second point. */
function others(snaps: readonly SnapPoint[], start: Pt): SnapPoint[] {
  return snaps.filter((s) => !samePoint(s.at, start))
}

/** The next (+1) or previous (−1) snap point after `current`, wrapping around; the first one without `current`. */
function cycle(list: readonly SnapPoint[], current: Pt | null, step: 1 | -1): SnapPoint | undefined {
  if (list.length === 0) return undefined
  const index = snapIndex(list, current)
  if (index < 0) return step === 1 ? list[0] : list.at(-1)
  return list[(index + step + list.length) % list.length]
}

/**
 * The second step of a tool, started at the snap point `at` (by Enter or a
 * tap): the ruler with 1 cm to the right (shortened, or turned in steps of
 * 90° if there is no room), the line through the next snap point, the
 * compass with radius 1 cm. Null for the name tool, which has no second step.
 */
export function startCursor(tool: BoardTool, at: Pt, state: BoardState, snaps: readonly SnapPoint[]): BoardCursor | null {
  switch (tool) {
    case 'ruler': {
      for (const direction of [0, 90, 180, 270]) {
        const length = fitLength(at, direction, FIRST_LENGTH, state.sheet)
        if (length > 0) return { step: 'ruler', start: at, length, direction, target: null }
      }
      return { step: 'ruler', start: at, length: 0, direction: 0, target: null }
    }
    case 'line':
      return { step: 'line', start: at, target: others(snaps, at)[0]?.at ?? null }
    case 'compass':
      return { step: 'compass', center: at, radius: FIRST_LENGTH }
    case 'set-square':
      return { step: 'align', center: at, rotation: firstRotation(state, at) }
    case 'name':
      return null
  }
}

/** The set square laid down at its rotation, with the first mark (see `firstMark`). */
export function placeSquare(state: BoardState, center: Pt, rotation: number): Extract<BoardCursor, { step: 'placed' }> {
  return { step: 'placed', center, rotation, mark: firstMark(state, center, rotation) }
}

/**
 * Outcome of a key: the new cursor, an announcement, and what to add to the
 * board (`draft`), if anything. With a draft the message is empty; the
 * board announces what was drawn (see `addedText`).
 */
export interface KeyOutcome {
  readonly cursor: BoardCursor
  readonly message: string
  readonly draft?: Draft
}

/**
 * The next free name of `names` (e.g. "C"), or undefined if all are taken.
 */
export function nextPointName(state: BoardState, names: readonly string[]): string | undefined {
  const taken = new Set(state.objects.flatMap((o) => (o.kind === 'point' ? [o.name] : [])))
  return names.find((name) => !taken.has(name))
}

/** A draft naming the point at `at`, or the reason why not. */
export function nameDraft(state: BoardState, at: Pt, names: readonly string[]): Draft | string {
  const existing = nameAt(state, at)
  if (existing) return `Der Punkt heißt schon ${existing}.`
  const name = nextPointName(state, names)
  if (!name) return 'Alle Namen sind vergeben.'
  return { kind: 'point', name, at }
}

/**
 * One key on the board (see the table in the project notes):
 * - choosing: ←/↑ previous, →/↓ next snap point (wrapping), Pos1/Ende first/last, Enter take it
 * - ruler: ↑/↓ length ±0,5 cm, →/← direction ±1°, Bild↑/↓ ±10°, Pos1/Ende end on the previous/next snap point
 * - line: arrows and Pos1/Ende choose the second snap point
 * - compass: ↑/→ and ↓/← radius ±0,5 cm, Bild↑/↓ ±1 cm
 * - set square, turning: →/← ±1°, Bild↑/↓ ±10°, Pos1/Ende zero edge on the
 *   previous/next line, ↑/↓ turn it over, Enter lay it down, Escape put it away
 * - set square, placed: →/← mark ±1°, Bild↑/↓ ±10°, Pos1/Ende mark on the
 *   previous/next crossing line, ↑/↓ turn it over, Enter draw the ray (not in
 *   `read` mode), Escape turn it again
 * - Enter draws (or names), Escape goes back to choosing
 *
 * Returns null for keys the board leaves alone (Escape while choosing, Bild↑/↓ while choosing).
 */
export function keyStep(
  state: BoardState,
  snaps: readonly SnapPoint[],
  tool: BoardTool,
  cursor: BoardCursor,
  key: BoardKey,
  names: readonly string[],
  mode: SetSquareMode = 'full',
): KeyOutcome | null {
  switch (cursor.step) {
    case 'choose':
      return chooseKey(state, snaps, tool, cursor, key, names)
    case 'ruler':
      return rulerKey(state, snaps, cursor, key)
    case 'line':
      return lineKey(state, snaps, cursor, key)
    case 'compass':
      return compassKey(state, cursor, key)
    case 'align':
      return alignKey(state, snaps, cursor, key)
    case 'placed':
      return placedKey(state, snaps, cursor, key, mode)
  }
}

function alignKey(
  state: BoardState,
  snaps: readonly SnapPoint[],
  cursor: Extract<BoardCursor, { step: 'align' }>,
  key: BoardKey,
): KeyOutcome {
  const say = (next: BoardCursor, prefix = ''): KeyOutcome => ({ cursor: next, message: prefix + cursorText(state, snaps, next) })
  switch (key) {
    case 'escape':
      return { cursor: { step: 'choose', at: cursor.center }, message: PUT_AWAY_TEXT }
    case 'enter': {
      const placed = placeSquare(state, cursor.center, cursor.rotation)
      return { cursor: placed, message: placedText(state, placed.center, placed.rotation, placed.mark) }
    }
    case 'up':
    case 'down':
      return say({ ...cursor, rotation: normalizeDegrees(cursor.rotation + 180) }, 'Umgedreht. ')
    case 'home':
    case 'end': {
      const list = alignments(legsAt(state, cursor.center))
      if (list.length === 0) return { cursor, message: NO_LEG_TEXT }
      const index = list.findIndex((a) => sameDirection(a.rotation, cursor.rotation))
      const step = key === 'end' ? 1 : -1
      const next = index < 0 ? (step === 1 ? list[0] : list.at(-1)) : list[(index + step + list.length) % list.length]
      return next ? say({ ...cursor, rotation: next.rotation }) : { cursor, message: NO_LEG_TEXT }
    }
    case 'left':
    case 'right':
    case 'page-up':
    case 'page-down': {
      const turn = key === 'right' ? DIRECTION_STEP : key === 'left' ? -DIRECTION_STEP : key === 'page-up' ? DIRECTION_PAGE : -DIRECTION_PAGE
      return say({ ...cursor, rotation: rasterDirection(cursor.rotation + turn) })
    }
  }
}

function placedKey(
  state: BoardState,
  snaps: readonly SnapPoint[],
  cursor: Extract<BoardCursor, { step: 'placed' }>,
  key: BoardKey,
  mode: SetSquareMode,
): KeyOutcome {
  const say = (next: BoardCursor, prefix = ''): KeyOutcome => ({ cursor: next, message: prefix + cursorText(state, snaps, next) })
  switch (key) {
    case 'escape': {
      const next: BoardCursor = { step: 'align', center: cursor.center, rotation: cursor.rotation }
      return say(next, 'Wieder drehen. ')
    }
    case 'enter':
      if (mode === 'read') return say(cursor)
      return { cursor, message: '', draft: squareDraft(state, cursor.center, cursor.rotation, cursor.mark) }
    case 'up':
    case 'down': {
      const placed = placeSquare(state, cursor.center, normalizeDegrees(cursor.rotation + 180))
      return { cursor: placed, message: `Umgedreht. ${placedText(state, placed.center, placed.rotation, placed.mark)}` }
    }
    case 'home':
    case 'end': {
      const list = crossings(legsAt(state, cursor.center), cursor.rotation)
      if (list.length === 0) return { cursor, message: NO_CROSSING_TEXT }
      const current = crossingAt(list, cursor.mark)
      const index = current ? list.indexOf(current) : -1
      const step = key === 'end' ? 1 : -1
      const next = index < 0 ? (step === 1 ? list[0] : list.at(-1)) : list[(index + step + list.length) % list.length]
      return next ? say({ ...cursor, mark: next.outer }) : { cursor, message: NO_CROSSING_TEXT }
    }
    case 'left':
    case 'right':
    case 'page-up':
    case 'page-down': {
      const change = key === 'right' ? DIRECTION_STEP : key === 'left' ? -DIRECTION_STEP : key === 'page-up' ? DIRECTION_PAGE : -DIRECTION_PAGE
      const wanted = Math.round(cursor.mark + change)
      const mark = Math.min(180, Math.max(0, wanted))
      if (Math.abs(mark - cursor.mark) < 1e-9) return { cursor, message: SCALE_END_TEXT }
      return say({ ...cursor, mark }, mark !== wanted ? `${SCALE_END_TEXT} ` : '')
    }
  }
}

function chooseKey(
  state: BoardState,
  snaps: readonly SnapPoint[],
  tool: BoardTool,
  cursor: Extract<BoardCursor, { step: 'choose' }>,
  key: BoardKey,
  names: readonly string[],
): KeyOutcome | null {
  if (key === 'escape' || key === 'page-up' || key === 'page-down') return null
  if (snaps.length === 0) return { cursor, message: 'Auf dem Blatt gibt es noch keinen Punkt.' }
  if (key === 'enter') {
    const current = snaps[snapIndex(snaps, cursor.at)]
    if (!current) return { cursor, message: 'Wähle zuerst mit den Pfeiltasten einen Punkt.' }
    if (tool === 'name') {
      const draft = nameDraft(state, current.at, names)
      return typeof draft === 'string' ? { cursor, message: draft } : { cursor, message: '', draft }
    }
    const next = startCursor(tool, current.at, state, snaps)
    return next ? { cursor: next, message: cursorText(state, snaps, next) } : null
  }
  let chosen: SnapPoint | undefined
  if (key === 'home') chosen = snaps[0]
  else if (key === 'end') chosen = snaps.at(-1)
  else chosen = cycle(snaps, cursor.at, key === 'right' || key === 'down' ? 1 : -1)
  if (!chosen) return { cursor, message: '' }
  const index = snapIndex(snaps, chosen.at)
  return {
    cursor: { step: 'choose', at: chosen.at },
    message: `${snapText(state, chosen)} (${index + 1} von ${snaps.length})`,
  }
}

/** Raster values of the ruler, also after it was on a target. */
function rulerRaster(cursor: Extract<BoardCursor, { step: 'ruler' }>): { length: number; direction: number } {
  if (!cursor.target) return { length: cursor.length, direction: cursor.direction }
  const distance = distanceBetween(cursor.start, cursor.target)
  return {
    length: Math.max(MIN_LENGTH, Math.round(distance / LENGTH_STEP) * LENGTH_STEP),
    direction: rasterDirection(directionOf(cursor.start, cursor.target)),
  }
}

function back(state: BoardState, at: Pt): KeyOutcome {
  const name = nameAt(state, at)
  return { cursor: { step: 'choose', at }, message: name ? `Abgebrochen. Zurück bei ${name}.` : 'Abgebrochen.' }
}

function rulerKey(
  state: BoardState,
  snaps: readonly SnapPoint[],
  cursor: Extract<BoardCursor, { step: 'ruler' }>,
  key: BoardKey,
): KeyOutcome {
  const say = (next: BoardCursor, prefix = ''): KeyOutcome => ({ cursor: next, message: prefix + cursorText(state, snaps, next) })
  switch (key) {
    case 'escape':
      return back(state, cursor.start)
    case 'enter': {
      const draft = cursorDraft(cursor)
      const end = rulerEnd(cursor)
      if (!draft || !end) return { cursor, message: 'Die Strecke passt in diese Richtung nicht aufs Blatt.' }
      return { cursor: { step: 'choose', at: end }, message: '', draft }
    }
    case 'home':
    case 'end': {
      const target = cycle(others(snaps, cursor.start), cursor.target, key === 'end' ? 1 : -1)
      if (!target) return { cursor, message: 'Es gibt keinen anderen Punkt.' }
      return say({ ...cursor, target: target.at })
    }
    case 'up':
    case 'down': {
      const { length, direction } = rulerRaster(cursor)
      const longest = maxLengthOnSheet(cursor.start, direction, state.sheet)
      if (key === 'up') {
        const next = length + LENGTH_STEP
        if (next > longest) return { cursor: { ...cursor, length, direction, target: null }, message: 'Rand erreicht.' }
        return say({ ...cursor, length: next, direction, target: null })
      }
      const next = length - LENGTH_STEP
      if (next < MIN_LENGTH) {
        return { cursor: { ...cursor, length, direction, target: null }, message: `Kürzer als ${lengthText(MIN_LENGTH)} geht nicht.` }
      }
      return say({ ...cursor, length: Math.min(next, longest), direction, target: null })
    }
    case 'left':
    case 'right':
    case 'page-up':
    case 'page-down': {
      const { length, direction } = rulerRaster(cursor)
      const turn = key === 'right' ? DIRECTION_STEP : key === 'left' ? -DIRECTION_STEP : key === 'page-up' ? DIRECTION_PAGE : -DIRECTION_PAGE
      const nextDirection = rasterDirection(direction + turn)
      // Keep the length if it fits, otherwise shorten it to the sheet.
      const fitted = fitLength(cursor.start, nextDirection, Math.max(length, MIN_LENGTH), state.sheet)
      const next: BoardCursor = { ...cursor, length: fitted, direction: nextDirection, target: null }
      if (fitted === 0) return { cursor: next, message: `Richtung ${nextDirection}°: In diese Richtung ist kein Platz.` }
      return say(next, fitted < length ? 'Gekürzt, sonst ginge die Strecke über den Rand. ' : '')
    }
  }
}

function lineKey(
  state: BoardState,
  snaps: readonly SnapPoint[],
  cursor: Extract<BoardCursor, { step: 'line' }>,
  key: BoardKey,
): KeyOutcome | null {
  if (key === 'escape') return back(state, cursor.start)
  if (key === 'page-up' || key === 'page-down') return { cursor, message: cursorText(state, snaps, cursor) }
  if (key === 'enter') {
    const draft = cursorDraft(cursor)
    if (!draft || !cursor.target) return { cursor, message: 'Es gibt keinen zweiten Punkt für die Gerade.' }
    return { cursor: { step: 'choose', at: cursor.target }, message: '', draft }
  }
  const list = others(snaps, cursor.start)
  const target =
    key === 'home' ? list[0] : key === 'end' ? list.at(-1) : cycle(list, cursor.target, key === 'right' || key === 'down' ? 1 : -1)
  if (!target) return { cursor, message: 'Es gibt keinen anderen Punkt.' }
  const next: BoardCursor = { ...cursor, target: target.at }
  return { cursor: next, message: cursorText(state, snaps, next) }
}

function compassKey(state: BoardState, cursor: Extract<BoardCursor, { step: 'compass' }>, key: BoardKey): KeyOutcome | null {
  if (key === 'escape') return back(state, cursor.center)
  if (key === 'enter') {
    return { cursor: { step: 'choose', at: cursor.center }, message: '', draft: { kind: 'circle', center: cursor.center, radius: cursor.radius } }
  }
  if (key === 'home' || key === 'end') return { cursor, message: cursorText(state, [], cursor) }
  const change =
    key === 'up' || key === 'right' ? LENGTH_STEP : key === 'down' || key === 'left' ? -LENGTH_STEP : key === 'page-up' ? RADIUS_PAGE : -RADIUS_PAGE
  const radius = cursor.radius + change
  if (radius > MAX_RADIUS) return { cursor, message: `Größer als ${lengthText(MAX_RADIUS)} geht nicht.` }
  if (radius < MIN_LENGTH) return { cursor, message: `Kleiner als ${lengthText(MIN_LENGTH)} geht nicht.` }
  const next: BoardCursor = { ...cursor, radius }
  return { cursor: next, message: cursorText(state, [], next) }
}

/**
 * The second step aimed at a pointer position `raw` (hover, drag or tap):
 * the ruler ends on a snap point within `snapDistance` cm, otherwise on the
 * raster; the line goes through the nearest snap point within reach (none
 * otherwise); the compass takes the distance on the raster. The set square
 * turns so that its middle line points to `raw` (`align`) or moves its mark
 * there (`placed`), see ./setSquare.
 */
export function aimCursor(
  cursor: BoardCursor,
  raw: Pt,
  state: BoardState,
  snaps: readonly SnapPoint[],
  snapDistance: number,
): BoardCursor {
  switch (cursor.step) {
    case 'choose':
      return cursor
    case 'ruler': {
      const near = nearestSnap(snaps, raw, snapDistance, cursor.start)
      if (near) return { ...cursor, target: near.at }
      const { length, direction } = rasterSegment(cursor.start, raw, state.sheet)
      return { ...cursor, length, direction, target: null }
    }
    case 'line': {
      const near = nearestSnap(snaps, raw, snapDistance, cursor.start)
      return { ...cursor, target: near?.at ?? null }
    }
    case 'compass':
      return { ...cursor, radius: rasterRadius(distanceBetween(cursor.center, raw)) }
    case 'align':
      return { ...cursor, rotation: rotationToward(state, cursor.center, raw, cursor.rotation) }
    case 'placed':
      return { ...cursor, mark: markToward(state, cursor.center, cursor.rotation, raw) }
  }
}
