import type { Crossing } from '../construction'
import { polarPoint, type Pt } from '../math'
import { layoutAngleMarks, type AngleMarkLayout, type ShapeBounds } from '../shapes'
import type { ProtractorSide, ProtractorWidget } from './types'

/**
 * The protractor widget (`protractor`): the set square lies with its centre
 * on S = (0|0) and the zero edge horizontal, the scale above (rotation 0, as
 * on the construction board: the outer 0° points to the right). SP lies on
 * the zero edge to the right or to the left; SQ turns in whole degrees. `q`
 * is the outer value of SQ (its direction), so the inner value is 180 − q.
 * With SP to the right the outer row starts with 0 on SP and α = q; with SP
 * to the left the inner row does and α = 180 − q. Coordinates in cm, y up.
 */

/** Length of both legs (cm): beyond the scale (radius 3,5 cm), so Q can be grabbed outside the numbers. */
export const PROTRACTOR_LEG = 4.5
export const PROTRACTOR_RANGE: readonly [number, number] = [1, 179]
/** Page keys turn SQ by this many degrees. */
export const PROTRACTOR_PAGE = 10
/** Frame of the drawing: the set square (10 × 5 cm) with room for the names. */
const BOUNDS: ShapeBounds = { minX: -5.4, maxX: 5.4, minY: -0.9, maxY: 5.6 }

export type ProtractorRow = 'outer' | 'inner'

export interface ProtractorModel {
  readonly start: number
  readonly first: ProtractorSide
  readonly switchable: boolean
  readonly target: number | undefined
  readonly bounds: ShapeBounds
}

export interface ProtractorState {
  readonly first: ProtractorSide
  /** Outer value of SQ = its direction in degrees, 1…179. */
  readonly q: number
}

export type ProtractorKey = 'up' | 'down' | 'page-up' | 'page-down' | 'home' | 'end'

export type ProtractorMove = { kind: 'moved'; state: ProtractorState } | { kind: 'edge' }

const inRange = (v: number) => Number.isInteger(v) && v >= PROTRACTOR_RANGE[0] && v <= PROTRACTOR_RANGE[1]
const clamp = (v: number) => Math.min(PROTRACTOR_RANGE[1], Math.max(PROTRACTOR_RANGE[0], v))

/** Problems of the widget data (empty if fine); English, like the other widgets. */
export function protractorProblems(widget: ProtractorWidget): string[] {
  const problems: string[] = []
  const [min, max] = PROTRACTOR_RANGE
  if (!inRange(widget.start)) problems.push(`protractor: start must be whole degrees within ${min}…${max}`)
  if (widget.first !== undefined && widget.first !== 'right' && widget.first !== 'left') {
    problems.push('protractor: first must be "right" or "left"')
  }
  if (widget.target !== undefined) {
    if (!inRange(widget.target)) problems.push(`protractor: target must be whole degrees within ${min}…${max}`)
    else if (widget.target === widget.start) problems.push('protractor: target equals the start value')
  }
  return problems
}

export function buildProtractor(widget: ProtractorWidget): ProtractorModel {
  return {
    start: widget.start,
    first: widget.first ?? 'right',
    switchable: widget.switchable === true,
    target: widget.target,
    bounds: BOUNDS,
  }
}

/** α between SP and SQ. */
export function angleValue(state: ProtractorState): number {
  return state.first === 'right' ? state.q : 180 - state.q
}

/** The row that starts with 0 on SP. */
export function countingRow(first: ProtractorSide): ProtractorRow {
  return first === 'right' ? 'outer' : 'inner'
}

/** The state with α = value (clamped to 1…179). */
export function withAngle(first: ProtractorSide, value: number): ProtractorState {
  const α = clamp(value)
  return { first, q: first === 'right' ? α : 180 - α }
}

export function initialProtractor(model: ProtractorModel): ProtractorState {
  return withAngle(model.first, model.start)
}

/** Keyboard, in terms of α (like any slider): up +1°, down −1°, page ±10°, Home 1°, End 179°; `edge` if nothing changes. */
export function protractorKey(state: ProtractorState, key: ProtractorKey): ProtractorMove {
  const α = angleValue(state)
  const wanted = {
    up: α + 1,
    down: α - 1,
    'page-up': α + PROTRACTOR_PAGE,
    'page-down': α - PROTRACTOR_PAGE,
    home: PROTRACTOR_RANGE[0],
    end: PROTRACTOR_RANGE[1],
  }[key]
  const next = withAngle(state.first, wanted)
  return next.q === state.q ? { kind: 'edge' } : { kind: 'moved', state: next }
}

/** Arrow, page and Home/End keys → ProtractorKey (right and up increase α). */
export function protractorKeyOf(key: string): ProtractorKey | null {
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return 'up'
    case 'ArrowLeft':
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
    default:
      return null
  }
}

/** Pointer at `raw`: SQ points to it, in whole degrees; below the zero edge it stays at the nearer end of the scale. */
export function aimProtractor(state: ProtractorState, raw: Pt): ProtractorState {
  if (Math.hypot(raw.x, raw.y) < 0.3) return state
  const direction = (Math.atan2(raw.y, raw.x) * 180) / Math.PI
  const q = raw.y <= 0 ? (raw.x >= 0 ? PROTRACTOR_RANGE[0] : PROTRACTOR_RANGE[1]) : clamp(Math.round(direction))
  return { first: state.first, q }
}

/** SP to the other side; SQ stays, so α becomes 180° − α and the other row counts. */
export function switchSide(state: ProtractorState): ProtractorState {
  return { first: state.first === 'right' ? 'left' : 'right', q: state.q }
}

export function reachesProtractorTarget(model: ProtractorModel, state: ProtractorState): boolean {
  return model.target !== undefined && angleValue(state) === model.target
}

// ---------------------------------------------------------------------------
// Drawing

export interface ProtractorLayout {
  readonly S: Pt
  readonly P: Pt
  readonly Q: Pt
  readonly mark: AngleMarkLayout
}

export function protractorLayout(state: ProtractorState): ProtractorLayout {
  const S = { x: 0, y: 0 }
  const P = polarPoint(S, PROTRACTOR_LEG, state.first === 'right' ? 0 : 180)
  const Q = polarPoint(S, PROTRACTOR_LEG, state.q)
  const α = angleValue(state)
  const [mark] = layoutAngleMarks(
    [{ id: 'α', at: S, from: state.first === 'right' ? 0 : state.q, sweep: α, tone: 'given', name: 'α' }],
    {
      lines: [
        [S, P],
        [S, Q],
      ],
      boxes: [],
      points: [S, P, Q],
    },
  )
  if (!mark) throw new Error('No angle mark')
  return { S, P, Q, mark }
}

/** SQ as it crosses the scale, for the lens. */
export function protractorCrossing(state: ProtractorState): Crossing {
  return { leg: { direction: state.q, kind: 'segment', name: 'SQ', toward: 'Q' }, outer: state.q }
}

// ---------------------------------------------------------------------------
// Texts

const ROW_ADJECTIVE: Record<ProtractorRow, string> = { outer: 'äußeren', inner: 'inneren' }
const ROW_ADVERB: Record<ProtractorRow, string> = { outer: 'außen', inner: 'innen' }

export const PROTRACTOR_HINT = 'Ziehe Q oder tippe auf die Skala. Es zählt die Zahlenreihe, die auf SP mit 0 beginnt.'
export const PROTRACTOR_KEYS = 'Pfeiltasten drehen SQ um 1°, Bild auf und Bild ab um 10°, Pos1 und Ende zu 1° und 179°.'
export const PROTRACTOR_EDGE = 'Ende der Skala.'
export const PROTRACTOR_SWITCH = 'SP auf die andere Seite'

/** "außen 47°, innen 133°" */
export function scaleText(state: ProtractorState): string {
  return `außen ${state.q}°, innen ${180 - state.q}°`
}

/** "Die 0 der äußeren Skala liegt auf SP. Lies außen ab: α = 47°." */
export function readingText(state: ProtractorState): string {
  const row = countingRow(state.first)
  return `Die 0 der ${ROW_ADJECTIVE[row]} Skala liegt auf SP. Lies ${ROW_ADVERB[row]} ab: α = ${angleValue(state)}°.`
}

/** "α = 47°; außen 47°, innen 133°" (value text of the slider) */
export function protractorValueText(state: ProtractorState): string {
  return `α = ${angleValue(state)}°; ${scaleText(state)}`
}

export function protractorTargetHint(target: number): string {
  return `Ziel: Stelle α = ${target}° ein.`
}

export function protractorTargetReached(target: number): string {
  return `Geschafft: α = ${target}°.`
}

/** "SQ: außen 47°, innen 133°. Die 0 der äußeren Skala liegt auf SP: α = 47°." plus "Geschafft …" */
export function protractorAnnouncement(model: ProtractorModel, state: ProtractorState): string {
  const row = countingRow(state.first)
  const parts = [`SQ: ${scaleText(state)}.`, `Die 0 der ${ROW_ADJECTIVE[row]} Skala liegt auf SP: α = ${angleValue(state)}°.`]
  if (model.target !== undefined && reachesProtractorTarget(model, state)) parts.push(protractorTargetReached(model.target))
  return parts.join(' ')
}

/** "SP zeigt jetzt nach links. …" */
export function switchedAnnouncement(model: ProtractorModel, state: ProtractorState): string {
  const side = state.first === 'right' ? 'rechts' : 'links'
  return `SP zeigt jetzt nach ${side}. ${protractorAnnouncement(model, state)}`
}

/** "Winkel α bei S zwischen SP und SQ. Das Geodreieck liegt mit der Mitte auf S, die Nullkante auf SP; SP zeigt nach rechts." */
export function describeProtractor(state: ProtractorState): string {
  const side = state.first === 'right' ? 'rechts' : 'links'
  return `Winkel α bei S zwischen SP und SQ. Das Geodreieck liegt mit der Mitte auf S, die Nullkante auf SP; SP zeigt nach ${side}`
}
