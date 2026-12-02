import {
  ccwAngle,
  curveContains,
  directionOf,
  distanceBetween,
  EPS_ANGLE,
  normalizeDegrees,
  samePoint,
  sameDirection,
  type Pt,
} from '../math'
import { curveOf, nameAt, type BoardObject, type BoardState, type Draft } from './board'

/**
 * The set square (Geodreieck) of the board, scaled down to the sheet of
 * 12 × 10 cm (a real one is 16 cm long). Lengths in cm:
 * - zero edge (Nullkante, the long side) 2 · HALF long, centre in its middle
 * - height HALF (right angle opposite the zero edge), middle line dashed
 * - degree scale on a half circle of radius SCALE_RADIUS, ticks every 1°,
 *   5° and 10°, two number rows every 10°: outer 0 → 180 counterclockwise,
 *   inner the other way round. The rows (2,85 and 2,42 cm) and their font
 *   sizes (6 and 5,2 px, src/index.css) leave neighbouring three-digit
 *   numbers apart at the top of the arc, where they stand side by side.
 *
 * Its position is the centre and the `rotation`: the direction (degrees,
 * counterclockwise from "to the right") in which the outer 0° lies. The scale
 * covers the directions rotation … rotation + 180; turning it over
 * (umdrehen) adds 180°. A mark on the scale is given by its outer value
 * 0 … 180; the ray drawn through it has the direction rotation + mark.
 */
export const SET_SQUARE = {
  half: 5,
  scaleRadius: 3.5,
  outerRow: 2.85,
  innerRow: 2.42,
  /** Tick lengths for 1°, 5° and 10°. */
  ticks: [0.15, 0.25, 0.4],
} as const

/** With the pointer the zero edge snaps onto lines within this many degrees, the mark onto crossing lines within MARK_SNAP. */
export const ALIGN_SNAP = 5
export const MARK_SNAP = 2
/** Below this distance from the centre (cm) the pointer does not turn the set square. */
export const TURN_SLACK = 0.5
/** Half the width of the lens in degrees. */
export const LENS_SPAN = 15

/** How the set square may be used: `full` reads and draws angles, `read` only reads (measuring). */
export type SetSquareMode = 'full' | 'read'

/**
 * A line leaving the centre in `direction`: a segment ending there, or either
 * half of a segment, ray or line through it. `name` is e.g. "SP" if both the
 * centre and the far end have names; `toward` is the name of the far end.
 */
export interface Leg {
  readonly direction: number
  readonly kind: 'segment' | 'ray' | 'line'
  readonly name: string | null
  readonly toward: string | null
}

/** Where a leg crosses the scale: its outer value (0 < outer < 180); the inner value is 180 − outer. */
export interface Crossing {
  readonly leg: Leg
  readonly outer: number
}

/** A rotation with the zero edge on a leg: the outer or the inner 0° lies on it. */
export interface Alignment {
  readonly rotation: number
  readonly leg: Leg
  readonly row: 'outer' | 'inner'
}

function legNamed(state: BoardState, center: Pt, kind: Leg['kind'], direction: number, far: Pt | null): Leg {
  const centerName = nameAt(state, center)
  const toward = far ? (nameAt(state, far) ?? null) : null
  return { direction: normalizeDegrees(direction), kind, name: centerName && toward ? `${centerName}${toward}` : null, toward }
}

function legsOf(state: BoardState, object: BoardObject, center: Pt): Leg[] {
  const curve = curveOf(object)
  if (!curve || !curveContains(curve, center)) return []
  switch (object.kind) {
    case 'segment': {
      const ends = [object.from, object.to].filter((p) => !samePoint(p, center))
      return ends.map((p) => legNamed(state, center, 'segment', directionOf(center, p), p))
    }
    case 'ray': {
      if (samePoint(object.origin, center)) return [legNamed(state, center, 'ray', object.direction, null)]
      return [
        legNamed(state, center, 'ray', object.direction, null),
        legNamed(state, center, 'ray', object.direction + 180, object.origin),
      ]
    }
    case 'line': {
      const [p, q] = object.through
      const direction = directionOf(p, q)
      const toward = (d: number) => [p, q].find((r) => !samePoint(r, center) && sameDirection(directionOf(center, r), d)) ?? null
      return [direction, direction + 180].map((d) => legNamed(state, center, 'line', d, toward(normalizeDegrees(d))))
    }
    default:
      return []
  }
}

/** The legs at `center` in drawing order (given figure first); equal directions count once. */
export function legsAt(state: BoardState, center: Pt): Leg[] {
  const legs: Leg[] = []
  for (const object of state.objects) {
    for (const leg of legsOf(state, object, center)) {
      if (!legs.some((l) => sameDirection(l.direction, leg.direction))) legs.push(leg)
    }
  }
  return legs
}

/** Rotations that put the zero edge on a leg: for each leg first with the outer, then with the inner 0° on it. */
export function alignments(legs: readonly Leg[]): Alignment[] {
  const list: Alignment[] = []
  for (const leg of legs) {
    for (const [rotation, row] of [
      [leg.direction, 'outer'],
      [normalizeDegrees(leg.direction + 180), 'inner'],
    ] as const) {
      if (!list.some((a) => sameDirection(a.rotation, rotation))) list.push({ rotation, leg, row })
    }
  }
  return list
}

/** The leg the zero edge lies on, with the row whose 0° is on it; null if none. */
export function alignedLeg(legs: readonly Leg[], rotation: number): { leg: Leg; row: 'outer' | 'inner' } | null {
  const outer = legs.find((l) => sameDirection(l.direction, rotation))
  if (outer) return { leg: outer, row: 'outer' }
  const inner = legs.find((l) => sameDirection(l.direction, rotation + 180))
  return inner ? { leg: inner, row: 'inner' } : null
}

/** Legs that cross the scale (not those on the zero edge), in leg order. */
export function crossings(legs: readonly Leg[], rotation: number): Crossing[] {
  return legs.flatMap((leg) => {
    const outer = ccwAngle(rotation, leg.direction)
    return outer > EPS_ANGLE && outer < 180 - EPS_ANGLE ? [{ leg, outer }] : []
  })
}

/** The crossing the mark lies on, if any. */
export function crossingAt(list: readonly Crossing[], mark: number): Crossing | undefined {
  return list.find((c) => Math.abs(c.outer - mark) <= EPS_ANGLE)
}

/** First rotation at a centre: the zero edge on the first leg (outer 0° on it), else to the right. */
export function firstRotation(state: BoardState, center: Pt): number {
  return alignments(legsAt(state, center))[0]?.rotation ?? 0
}

/** First mark of a placed set square: on the first line that crosses the scale, else on the middle line (90°). */
export function firstMark(state: BoardState, center: Pt, rotation: number): number {
  return crossings(legsAt(state, center), rotation)[0]?.outer ?? 90
}

/** Rotation for the pointer at `raw`: the middle line points to it; snaps onto legs within ALIGN_SNAP, else to whole degrees. */
export function rotationToward(state: BoardState, center: Pt, raw: Pt, current: number): number {
  if (distanceBetween(center, raw) < TURN_SLACK) return current
  const wanted = normalizeDegrees(directionOf(center, raw) - 90)
  let best: number | null = null
  let bestGap = ALIGN_SNAP
  for (const a of alignments(legsAt(state, center))) {
    const turn = ccwAngle(a.rotation, wanted)
    const gap = Math.min(turn, 360 - turn)
    if (gap <= bestGap) {
      best = a.rotation
      bestGap = gap
    }
  }
  return best ?? normalizeDegrees(Math.round(wanted))
}

/** Which part of a placed set square the pointer at `raw` is on: its centre, the side of the scale, or the other side. */
export function squareZone(center: Pt, rotation: number, raw: Pt, reach: number): 'center' | 'scale' | 'other' {
  if (distanceBetween(center, raw) <= reach) return 'center'
  return ccwAngle(rotation, directionOf(center, raw)) <= 180 ? 'scale' : 'other'
}

/** Mark for the pointer at `raw`: the outer value of its direction, onto crossing lines within MARK_SNAP, else whole degrees (0 … 180). */
export function markToward(state: BoardState, center: Pt, rotation: number, raw: Pt): number {
  const turn = ccwAngle(rotation, directionOf(center, raw))
  const outer = turn <= 180 ? turn : turn > 270 ? 0 : 180
  const near = crossings(legsAt(state, center), rotation).find((c) => Math.abs(c.outer - outer) <= MARK_SNAP)
  return near ? near.outer : Math.min(180, Math.max(0, Math.round(outer)))
}

/**
 * What drawing at the mark adds: a ray from the centre through the mark, with
 * an angle mark (Winkelbogen) between it and the leg on the zero edge (the
 * outer side if there is none). No arc at 0° and 180°.
 */
export function squareDraft(state: BoardState, center: Pt, rotation: number, mark: number): Draft {
  const direction = normalizeDegrees(rotation + mark)
  if (mark <= EPS_ANGLE || mark >= 180 - EPS_ANGLE) return { kind: 'ray', origin: center, direction }
  const aligned = alignedLeg(legsAt(state, center), rotation)
  const arc = aligned?.row === 'inner' ? { from: direction, sweep: 180 - mark } : { from: normalizeDegrees(rotation), sweep: mark }
  return { kind: 'ray', origin: center, direction, arc }
}

/** Visible ticks of the lens around the outer value `focus`: whole degrees from 0 to 180, with their kind. */
export function lensTicks(focus: number, span = LENS_SPAN): { value: number; size: 1 | 5 | 10 }[] {
  const ticks: { value: number; size: 1 | 5 | 10 }[] = []
  for (let value = Math.max(0, Math.ceil(focus - span)); value <= Math.min(180, Math.floor(focus + span)); value++) {
    ticks.push({ value, size: value % 10 === 0 ? 10 : value % 5 === 0 ? 5 : 1 })
  }
  return ticks
}

// ---------------------------------------------------------------------------
// Texts

/** `47°`; off whole degrees `etwa 53°`. */
export function readingText(degrees: number): string {
  const whole = Math.round(degrees)
  return Math.abs(degrees - whole) <= 0.05 ? `${whole}°` : `etwa ${whole}°`
}

/** "SP", "der Strecke", "dem Strahl", "der Geraden" (after "auf"). */
export function legText(leg: Leg): string {
  if (leg.name) return leg.name
  return leg.kind === 'segment' ? 'der Strecke' : leg.kind === 'ray' ? 'dem Strahl' : 'der Geraden'
}

/** Short name of a leg in the lens: "SQ", else "Linie". */
export function legLabel(leg: Leg): string {
  return leg.name ?? 'Linie'
}

function at(state: BoardState, center: Pt): string {
  const name = nameAt(state, center)
  return name ? `an ${name}` : 'am gewählten Punkt'
}

function whole(degrees: number): string {
  const rounded = Math.round(degrees * 10) / 10
  return `${String(rounded + 0).replace('.', ',')}°`
}

/**
 * Where the set square lies, e.g. "Geodreieck an S. Nullkante auf SP, die
 * äußere Skala beginnt bei P mit 0°." or "Geodreieck an S. Nullkante in
 * Richtung 35°."
 */
export function alignText(state: BoardState, center: Pt, rotation: number): string {
  const aligned = alignedLeg(legsAt(state, center), rotation)
  const where = `Geodreieck ${at(state, center)}.`
  if (!aligned) return `${where} Nullkante in Richtung ${whole(normalizeDegrees(rotation))}.`
  const row = aligned.row === 'outer' ? 'äußere' : 'innere'
  const start = aligned.leg.toward ? `bei ${aligned.leg.toward}` : 'dort'
  return `${where} Nullkante auf ${legText(aligned.leg)}, die ${row} Skala beginnt ${start} mit 0°.`
}

/**
 * The mark with both readings, e.g. "Markierung auf SQ: außen 47°, innen
 * 133°." The board never says which row is right.
 */
export function markText(state: BoardState, center: Pt, rotation: number, mark: number): string {
  const values = `außen ${readingText(mark)}, innen ${readingText(180 - mark)}`
  const on = crossingAt(crossings(legsAt(state, center), rotation), mark)
  if (on) return `Markierung auf ${legText(on.leg)}: ${values}.`
  if (Math.abs(mark - 90) <= EPS_ANGLE) return `Markierung auf der Mittellinie: ${values}.`
  return `Markierung: ${values}.`
}

/** After laying the set square down: "Geodreieck liegt. Markierung auf SQ: außen 47°, innen 133°." */
export function placedText(state: BoardState, center: Pt, rotation: number, mark: number): string {
  const none = crossings(legsAt(state, center), rotation).length === 0 ? ' Keine Linie kreuzt die Skala.' : ''
  return `Geodreieck liegt.${none} ${markText(state, center, rotation, mark)}`
}

export const SCALE_END_TEXT = 'Ende der Skala.'
export const NO_LEG_TEXT = 'Durch diesen Punkt geht keine Linie.'
export const NO_CROSSING_TEXT = 'Keine Linie kreuzt die Skala.'
export const PUT_AWAY_TEXT = 'Geodreieck weggelegt.'
