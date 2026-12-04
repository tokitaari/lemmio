import { directionOf, polarPoint, type Pt, type TriangleAngleName, type Vec } from '../math'
import { placeNames, textSize, type ShapeBounds, type TextBox } from '../shapes'
import {
  ANGLE_SUM_HEIGHT,
  ANGLE_SUM_NAMES,
  ANGLE_SUM_REACH,
  ANGLE_SUM_SIDE,
  ANGLE_SUM_SIDE_LIMIT,
  angleSumLine,
  anglesOf,
  apexOf,
  isAllowedApex,
  type AngleSumAngles,
} from './angleSum'
import type { PieceMotion } from './decompose'
import type { TearCornersWidget } from './types'

/**
 * Logic of the `tear-corners` widget: the three corners of a triangle are
 * torn off and laid side by side at a point D of a line g below the
 * triangle, where they form a straight angle (gestreckter Winkel).
 *
 * | frame | what happens                                                     |
 * |-------|------------------------------------------------------------------|
 * | 0     | the triangle, its corners coloured (α pink, β warning, γ success) |
 * | 1     | the corners are torn off: they move a little outwards            |
 * | 2     | α and β slide to D on g (moved only)                              |
 * | 3     | γ turns by 180° into the gap; the sum line appears                |
 *
 * A = (0|0), B = (c|0) and C as in `angle-sum` (same area, same law of
 * sines). Coordinates in cm, y up, as in src/shapes. The view is
 * src/components/cards/TearCornersView.tsx.
 */

/** Smallest angle (also γ): narrower pieces have no room for their name. */
export const TEAR_MIN = 20
/** Largest radius of the pieces in cm; smaller if a side next to a corner is short. */
export const TEAR_RADIUS = 1.4
/** How far the torn pieces move outwards in frame 1 (cm). */
export const TEAR_SHIFT = 0.4
/** Share of the shortest side that a piece may reach at most. */
const RADIUS_SHARE = 0.45
/** Space between AB and the top of the half disc on g (cm). */
const LINE_GAP = 1.2
/** How far g reaches beyond the half disc and the triangle (cm). */
const LINE_OVERHANG = 0.8
/** Teeth of the torn edge: depth (cm) and angular spacing (degrees). */
const TOOTH_DEPTH = 0.12
const TOOTH_STEP = 6
/** Half width of a name in cm, for the room a name needs inside its piece. */
const NAME_HALF = 0.24
/** Distance of a name outside a piece that is too narrow (cm beyond the arc). */
const NAME_OUTSIDE = 0.35
/** Radius of the dashed half circle that marks the straight angle, beyond the pieces (cm). */
const STRAIGHT_GAP = 0.3
/** Room around everything (cm). */
const FRAME = 0.7
const RAD = Math.PI / 180

export const TEAR_STEPS = 3

export interface TearPiece {
  /** α, β or γ; stable across frames, so the view keeps the element and can animate it. */
  id: TriangleAngleName
  /** Vertex first, then the torn arc. */
  points: readonly Vec[]
  /** Centre of the name. */
  label: Vec
  /** How the piece got here from the frame before. */
  enter?: PieceMotion
  /** Position among pieces that move together, for a slight stagger. */
  order?: number
}

export interface TearFrame {
  caption: string
  pieces: readonly TearPiece[]
  /** The triangle is only a dashed outline (its corners are torn off). */
  torn: boolean
  /** The line g with the point D is drawn; `lineAppears` in the frame where it fades in. */
  line: boolean
  lineAppears: boolean
  /** The half circle of the straight angle and the sum line are shown. */
  straight: boolean
}

export interface TearCornersModel {
  c: number
  angles: AngleSumAngles
  A: Pt
  B: Pt
  C: Pt
  /** Radius of all three pieces (equal, so that they form a half disc). */
  radius: number
  /** Where the pieces meet, on g below the middle of AB. */
  D: Pt
  /** Ends of g. */
  line: readonly [Vec, Vec]
  /** Centres of the names A, B, C (in this order), placed once for all frames. */
  names: readonly TextBox[]
  /** Frame 0 is the triangle, then one frame per step. */
  frames: readonly TearFrame[]
  /** Frame in cm that holds every frame, so nothing jumps. */
  bounds: ShapeBounds
}

const isHalf = (v: number) => Number.isFinite(v) && Number.isInteger(v * 2)

/** Problems of the widget data (empty if fine); English, like the other widgets. */
export function tearCornersProblems(widget: TearCornersWidget): string[] {
  const at = 'tear-corners'
  const c = widget.c ?? ANGLE_SUM_SIDE
  const [min, max] = ANGLE_SUM_SIDE_LIMIT
  if (!isHalf(c) || c < min || c > max) return [`${at}: c must be a length in cm, whole or ,5, within ${min}…${max}`]
  const { α, β } = widget.angles
  if (!Number.isInteger(α) || !Number.isInteger(β)) return [`${at}: angles must be whole degrees`]
  const angles = anglesOf(α, β)
  if (ANGLE_SUM_NAMES.some((name) => angles[name] < TEAR_MIN)) {
    return [`${at}: every angle (also γ = ${angles.γ}°) must be at least ${TEAR_MIN}°`]
  }
  if (!isAllowedApex(c, α, β)) {
    return [
      `${at}: C lies outside its area (at most ${ANGLE_SUM_REACH} cm beside AB, ${ANGLE_SUM_HEIGHT[0]}…${ANGLE_SUM_HEIGHT[1]} cm above it)`,
    ]
  }
  return []
}

const vec = (p: Pt): Vec => [p.x, p.y]
const add = (p: Pt, v: Pt): Pt => ({ x: p.x + v.x, y: p.y + v.y })
const minus = (p: Pt, q: Pt): Pt => ({ x: p.x - q.x, y: p.y - q.y })

/**
 * Outline of a torn corner: the vertex, then the arc from `from`
 * counterclockwise through `sweep` with small teeth (the torn edge). Both
 * ends of the arc lie on the full radius, so neighbouring pieces meet along
 * their straight edges.
 */
export function tornPiece(at: Pt, from: number, sweep: number, radius: number): Vec[] {
  const teeth = 2 * Math.max(1, Math.round(sweep / (2 * TOOTH_STEP)))
  const arc = Array.from({ length: teeth + 1 }, (_, i) =>
    vec(polarPoint(at, i % 2 === 1 ? radius - TOOTH_DEPTH : radius, from + (sweep * i) / teeth)),
  )
  return [vec(at), ...arc]
}

/**
 * Centre of the name of a piece: on its bisector, far enough out for the
 * name to fit between the edges, or just beyond the arc if the piece is too
 * narrow.
 */
export function pieceLabel(at: Pt, from: number, sweep: number, radius: number): Vec {
  const half = Math.sin((sweep / 2) * RAD)
  const needed = half > 0 ? NAME_HALF / half : Infinity
  const inside = Math.max(needed, 0.55 * radius)
  const distance = inside > 0.8 * radius ? radius + NAME_OUTSIDE : inside
  return vec(polarPoint(at, distance, from + sweep / 2))
}

interface Corner {
  id: TriangleAngleName
  at: Pt
  from: number
}

function piece(corner: Corner, sweep: number, radius: number, extra: Pick<TearPiece, 'enter' | 'order'> = {}): TearPiece {
  return {
    id: corner.id,
    points: tornPiece(corner.at, corner.from, sweep, radius),
    label: pieceLabel(corner.at, corner.from, sweep, radius),
    ...extra,
  }
}

export function buildTearCorners(widget: TearCornersWidget): TearCornersModel {
  const c = widget.c ?? ANGLE_SUM_SIDE
  const angles = anglesOf(widget.angles.α, widget.angles.β)
  const A = { x: 0, y: 0 }
  const B = { x: c, y: 0 }
  const C = apexOf(c, angles)
  const shortest = Math.min(c, Math.hypot(C.x, C.y), Math.hypot(C.x - c, C.y))
  const radius = Math.min(TEAR_RADIUS, Math.round(RADIUS_SHARE * shortest * 10) / 10)
  const D = { x: c / 2, y: -(radius + LINE_GAP) }

  // Corners in place: α at A from AB, β at B from BC, γ at C from CA (all counterclockwise inside).
  const home: Record<TriangleAngleName, Corner> = {
    α: { id: 'α', at: A, from: 0 },
    β: { id: 'β', at: B, from: 180 - angles.β },
    γ: { id: 'γ', at: C, from: directionOf(C, A) },
  }
  // Torn off: each corner moves outwards, against its bisector.
  const shift = (corner: Corner): Pt => polarPoint({ x: 0, y: 0 }, TEAR_SHIFT, corner.from + angles[corner.id] / 2 + 180)
  const torn: Record<TriangleAngleName, Corner> = {
    α: { ...home.α, at: add(A, shift(home.α)) },
    β: { ...home.β, at: add(B, shift(home.β)) },
    γ: { ...home.γ, at: add(C, shift(home.γ)) },
  }
  // At D: α keeps its direction (0…α), β too (180° − β … 180°), γ turned by 180° fills α … 180° − β.
  const atD: Record<TriangleAngleName, Corner> = {
    α: { id: 'α', at: D, from: 0 },
    β: { id: 'β', at: D, from: 180 - angles.β },
    γ: { id: 'γ', at: D, from: angles.α },
  }
  const by = (from: Pt, to: Pt): PieceMotion => ({ kind: 'translate', by: vec(minus(to, from)) })
  const turnAbout = vec({ x: (torn.γ.at.x + D.x) / 2, y: (torn.γ.at.y + D.y) / 2 })

  const frames: TearFrame[] = [
    {
      caption: 'Ein Dreieck mit den Winkeln α, β und γ.',
      pieces: ANGLE_SUM_NAMES.map((id) => piece(home[id], angles[id], radius)),
      torn: false,
      line: false,
      lineAppears: false,
      straight: false,
    },
    {
      caption: 'Reiße die drei Ecken ab.',
      pieces: ANGLE_SUM_NAMES.map((id) => piece(torn[id], angles[id], radius, { enter: by(home[id].at, torn[id].at) })),
      torn: true,
      line: false,
      lineAppears: false,
      straight: false,
    },
    {
      caption: 'Lege α und β an der Geraden g im Punkt D an. Die beiden Ecken werden dabei nur verschoben.',
      pieces: [
        piece(atD.α, angles.α, radius, { enter: by(torn.α.at, D), order: 0 }),
        piece(atD.β, angles.β, radius, { enter: by(torn.β.at, D), order: 1 }),
        piece(torn.γ, angles.γ, radius),
      ],
      torn: true,
      line: true,
      lineAppears: true,
      straight: false,
    },
    {
      caption:
        'Lege γ in die Lücke; die Ecke wird dafür um 180° gedreht. Zusammen bilden α, β und γ einen gestreckten Winkel.',
      pieces: [
        piece(atD.α, angles.α, radius),
        piece(atD.β, angles.β, radius),
        piece(atD.γ, angles.γ, radius, { enter: { kind: 'rotate', about: turnAbout } }),
      ],
      torn: true,
      line: true,
      lineAppears: false,
      straight: true,
    },
  ]

  const left = Math.min(0, C.x, D.x - radius) - LINE_OVERHANG
  const right = Math.max(c, C.x, D.x + radius) + LINE_OVERHANG
  const line: readonly [Vec, Vec] = [
    [left, D.y],
    [right, D.y],
  ]

  const corners = [A, B, C]
  const sides: [Pt, Pt][] = [
    [A, B],
    [B, C],
    [C, A],
  ]
  // Names are placed once for all frames, off the sides, off g and off every piece in every
  // frame. A piece is a filled area (a name may neither lie on it nor cross its torn edge);
  // unlike the sides it hides nothing, so a name may stand beyond a torn-off corner.
  const pieces = frames.flatMap((frame) => frame.pieces)
  const areas = pieces.map((p) => p.points.map(([x, y]) => ({ x, y })))
  const pieceNames = pieces.map((p): TextBox => ({ at: { x: p.label[0], y: p.label[1] }, ...textSize(1) }))
  const g: [Pt, Pt] = [
    { x: left, y: D.y },
    { x: right, y: D.y },
  ]
  const names = placeNames(
    ['A', 'B', 'C'].map((name, i) => ({ name, at: corners[i] ?? C })),
    { lines: sides, arcs: [g], boxes: pieceNames, points: corners, areas },
  )

  const xs: number[] = [left, right]
  const ys: number[] = [D.y - 0.6]
  for (const frame of frames) {
    for (const p of frame.pieces) {
      for (const [x, y] of [...p.points, p.label]) {
        xs.push(x)
        ys.push(y)
      }
    }
  }
  for (const p of corners) {
    xs.push(p.x)
    ys.push(p.y)
  }
  for (const box of names) {
    xs.push(box.at.x - box.width / 2, box.at.x + box.width / 2)
    ys.push(box.at.y - box.height / 2, box.at.y + box.height / 2)
  }
  const bounds: ShapeBounds = {
    minX: Math.min(...xs) - FRAME,
    maxX: Math.max(...xs) + FRAME,
    minY: Math.min(...ys) - FRAME,
    maxY: Math.max(...ys) + FRAME,
  }

  return { c, angles, A, B, C, radius, D, line, names, frames, bounds }
}

export function tearFrame(model: TearCornersModel, index: number): TearFrame {
  const frame = model.frames[Math.max(0, Math.min(model.frames.length - 1, index))]
  if (!frame) throw new RangeError('A tear-corners model always has frames')
  return frame
}

/** Radius of the dashed half circle over g that marks the straight angle. */
export function straightRadius(model: TearCornersModel): number {
  return model.radius + STRAIGHT_GAP
}

/** "α + β + γ = 50° + 60° + 70° = 180°" */
export function tearSumLine(model: TearCornersModel): string {
  return angleSumLine(model.angles)
}

/** Text of the live region for a frame: its caption, at the end with the sum line. */
export function describeTearFrame(model: TearCornersModel, index: number): string {
  const frame = tearFrame(model, index)
  return frame.straight ? `${frame.caption} ${tearSumLine(model)}.` : frame.caption
}

/** Accessible name of the drawing: "Dreieck ABC mit α = 50°, β = 60° und γ = 70°." */
export function describeTearCorners(model: TearCornersModel): string {
  const { α, β, γ } = model.angles
  return `Dreieck ABC mit α = ${α}°, β = ${β}° und γ = ${γ}°`
}
