import { directionOf, polarPoint, type Pt, type TriangleAngleName } from '../math'
import { arcSegments, layoutAngleMarks, placeNames, type AngleMarkLayout, type AngleMarkSpec, type ShapeBounds, type TextBox } from '../shapes'
import type { AngleSumTarget, AngleSumWidget } from './types'

/**
 * The angle sum widget (`angle-sum`): A = (0|0) and B = (c|0) are fixed, C
 * snaps so that α and β are whole degrees, γ = 180° − α − β follows. C stays
 * inside a fixed area (so the figure keeps its frame while C is dragged) and
 * every angle stays at least ANGLE_SUM_MIN. Coordinates in cm, y up.
 */

/** Smallest angle (also γ). */
export const ANGLE_SUM_MIN = 10
/** Default length of AB in cm, and the allowed lengths (whole or ,5). */
export const ANGLE_SUM_SIDE = 6
export const ANGLE_SUM_SIDE_LIMIT: readonly [number, number] = [4, 7]
/** C stays at most this far left of A and right of B (cm) … */
export const ANGLE_SUM_REACH = 2.5
/** … at a height of 1…6 cm above AB. */
export const ANGLE_SUM_HEIGHT: readonly [number, number] = [1, 6]
/** A key moves C at least this far (cm) before it snaps again. */
export const ANGLE_SUM_KEY_STEP = 0.25
/** A key looks at most this far (cm) for a new snapped position. */
const KEY_REACH = 2
/** Room around the area for names and labels (cm). */
const FRAME = 1.3
/** Search radius (degrees) around the rounded angles when snapping. */
const SNAP_SEARCH = 8
const EPS = 1e-6
const RAD = Math.PI / 180

export const ANGLE_SUM_NAMES: readonly TriangleAngleName[] = ['α', 'β', 'γ']

export interface AngleSumAngles {
  readonly α: number
  readonly β: number
  readonly γ: number
}

/** Where C may lie. */
export interface AngleSumArea {
  readonly minX: number
  readonly maxX: number
  readonly minY: number
  readonly maxY: number
}

export interface AngleSumModel {
  readonly c: number
  readonly A: Pt
  readonly B: Pt
  readonly area: AngleSumArea
  readonly start: AngleSumAngles
  readonly target: AngleSumTarget | undefined
  /** Fixed frame of the drawing. */
  readonly bounds: ShapeBounds
}

export type AngleSumKey = 'left' | 'right' | 'up' | 'down' | 'home'

export type AngleSumMove = { kind: 'moved'; angles: AngleSumAngles } | { kind: 'edge' }

export function anglesOf(α: number, β: number): AngleSumAngles {
  return { α, β, γ: 180 - α - β }
}

function areaOf(c: number): AngleSumArea {
  return { minX: -ANGLE_SUM_REACH, maxX: c + ANGLE_SUM_REACH, minY: ANGLE_SUM_HEIGHT[0], maxY: ANGLE_SUM_HEIGHT[1] }
}

function inArea(area: AngleSumArea, p: Pt): boolean {
  return p.x >= area.minX - EPS && p.x <= area.maxX + EPS && p.y >= area.minY - EPS && p.y <= area.maxY + EPS
}

function clampToArea(area: AngleSumArea, p: Pt): Pt {
  return { x: Math.min(area.maxX, Math.max(area.minX, p.x)), y: Math.min(area.maxY, Math.max(area.minY, p.y)) }
}

/** C for the angles α at A and β at B (law of sines: AC = c · sin β / sin(α + β)). */
export function apexOf(c: number, angles: Pick<AngleSumAngles, 'α' | 'β'>): Pt {
  const b = (c * Math.sin(angles.β * RAD)) / Math.sin((angles.α + angles.β) * RAD)
  return polarPoint({ x: 0, y: 0 }, b, angles.α)
}

/** Whole degrees, every angle at least ANGLE_SUM_MIN and C inside its area. */
export function isAllowedApex(c: number, α: number, β: number): boolean {
  const γ = 180 - α - β
  if (![α, β].every(Number.isInteger)) return false
  if (α < ANGLE_SUM_MIN || β < ANGLE_SUM_MIN || γ < ANGLE_SUM_MIN) return false
  return inArea(areaOf(c), apexOf(c, { α, β }))
}

function isHalf(v: number): boolean {
  return Number.isFinite(v) && Number.isInteger(v * 2)
}

/** Every value of `angle` that some allowed position of C gives. */
export function reachableValues(c: number, angle: TriangleAngleName): Set<number> {
  const values = new Set<number>()
  for (let α = ANGLE_SUM_MIN; α <= 180 - 2 * ANGLE_SUM_MIN; α++) {
    for (let β = ANGLE_SUM_MIN; α + β <= 180 - ANGLE_SUM_MIN; β++) {
      if (isAllowedApex(c, α, β)) values.add(anglesOf(α, β)[angle])
    }
  }
  return values
}

/** Problems of the widget data (empty if fine); English, like the other widgets. */
export function angleSumProblems(widget: AngleSumWidget): string[] {
  const problems: string[] = []
  const c = widget.c ?? ANGLE_SUM_SIDE
  const [min, max] = ANGLE_SUM_SIDE_LIMIT
  if (!isHalf(c) || c < min || c > max) {
    return [`angle-sum: c must be a length in cm, whole or ,5, within ${min}…${max}`]
  }
  const { α, β } = widget.start
  if (!Number.isInteger(α) || !Number.isInteger(β)) return ['angle-sum: start angles must be whole degrees']
  const start = anglesOf(α, β)
  if (ANGLE_SUM_NAMES.some((name) => start[name] < ANGLE_SUM_MIN)) {
    return [`angle-sum: every angle (also γ = ${start.γ}°) must be at least ${ANGLE_SUM_MIN}°`]
  }
  if (!isAllowedApex(c, α, β)) {
    problems.push(
      `angle-sum: C lies outside its area (at most ${ANGLE_SUM_REACH} cm beside AB, ${ANGLE_SUM_HEIGHT[0]}…${ANGLE_SUM_HEIGHT[1]} cm above it)`,
    )
  }
  const target = widget.target
  if (target) {
    if (!ANGLE_SUM_NAMES.includes(target.angle)) problems.push('angle-sum: target angle must be α, β or γ')
    else if (!Number.isInteger(target.value)) problems.push('angle-sum: target must be whole degrees')
    else if (target.value === start[target.angle]) problems.push('angle-sum: target equals the start value')
    else if (!reachableValues(c, target.angle).has(target.value)) {
      problems.push(`angle-sum: target ${target.angle} = ${target.value}° cannot be reached`)
    }
  }
  return problems
}

export function buildAngleSum(widget: AngleSumWidget): AngleSumModel {
  const c = widget.c ?? ANGLE_SUM_SIDE
  const area = areaOf(c)
  return {
    c,
    A: { x: 0, y: 0 },
    B: { x: c, y: 0 },
    area,
    start: anglesOf(widget.start.α, widget.start.β),
    target: widget.target,
    bounds: { minX: area.minX - FRAME, maxX: area.maxX + FRAME, minY: -FRAME, maxY: area.maxY + FRAME },
  }
}

export function sameAngles(a: AngleSumAngles, b: AngleSumAngles): boolean {
  return a.α === b.α && a.β === b.β
}

/**
 * The allowed angles whose C lies nearest to `p`, searched around the
 * angles that `p` itself has at A and B; null if there are none nearby.
 */
function nearestAllowed(model: AngleSumModel, p: Pt): AngleSumAngles | null {
  const α0 = directionOf(model.A, p)
  const β0 = 180 - directionOf(model.B, p)
  for (let k = 0; k <= SNAP_SEARCH; k++) {
    let best: { angles: AngleSumAngles; distance: number } | null = null
    for (let α = Math.floor(α0) - k; α <= Math.ceil(α0) + k; α++) {
      for (let β = Math.floor(β0) - k; β <= Math.ceil(β0) + k; β++) {
        if (!isAllowedApex(model.c, α, β)) continue
        const q = apexOf(model.c, { α, β })
        const distance = Math.hypot(q.x - p.x, q.y - p.y)
        if (!best || distance < best.distance) best = { angles: anglesOf(α, β), distance }
      }
    }
    if (best) return best.angles
  }
  return null
}

/** Pointer: C snaps to the allowed position nearest to the pointer (kept inside the area). */
export function snapApex(model: AngleSumModel, raw: Pt, current: AngleSumAngles): AngleSumAngles {
  return nearestAllowed(model, clampToArea(model.area, raw)) ?? current
}

const KEY_DIRECTIONS: Record<Exclude<AngleSumKey, 'home'>, Pt> = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: 1 },
  down: { x: 0, y: -1 },
}

/**
 * Keyboard: C moves in the direction of the arrow, at least
 * ANGLE_SUM_KEY_STEP, and snaps to the nearest allowed position that lies
 * further in that direction; `edge` at the border of the area or of the
 * angles. Home goes back to the start (`edge` if already there).
 */
export function moveApex(model: AngleSumModel, angles: AngleSumAngles, key: AngleSumKey): AngleSumMove {
  if (key === 'home') return sameAngles(angles, model.start) ? { kind: 'edge' } : { kind: 'moved', angles: model.start }
  const dir = KEY_DIRECTIONS[key]
  const from = apexOf(model.c, angles)
  for (let d = ANGLE_SUM_KEY_STEP; d <= KEY_REACH + EPS; d += ANGLE_SUM_KEY_STEP) {
    const target = { x: from.x + d * dir.x, y: from.y + d * dir.y }
    if (!inArea(model.area, target)) break
    const next = nearestAllowed(model, target)
    if (!next || sameAngles(next, angles)) continue
    const q = apexOf(model.c, next)
    if ((q.x - from.x) * dir.x + (q.y - from.y) * dir.y > 0.01) return { kind: 'moved', angles: next }
  }
  return { kind: 'edge' }
}

/** Arrow keys and Home → AngleSumKey. */
export function angleSumKey(key: string): AngleSumKey | null {
  switch (key) {
    case 'ArrowLeft':
      return 'left'
    case 'ArrowRight':
      return 'right'
    case 'ArrowUp':
      return 'up'
    case 'ArrowDown':
      return 'down'
    case 'Home':
      return 'home'
    default:
      return null
  }
}

export function reachesTarget(model: AngleSumModel, angles: AngleSumAngles): boolean {
  return model.target !== undefined && angles[model.target.angle] === model.target.value
}

// ---------------------------------------------------------------------------
// Drawing

export interface AngleSumLayout {
  readonly C: Pt
  readonly marks: readonly AngleMarkLayout[]
  /** Boxes of the names A, B, C (in this order). */
  readonly names: readonly TextBox[]
}

/** Arcs with the names only (α at A, β at B, γ at C), counterclockwise inside the triangle. */
export function angleSumSpecs(model: AngleSumModel, angles: AngleSumAngles): AngleMarkSpec[] {
  const C = apexOf(model.c, angles)
  return [
    { id: 'α', at: model.A, from: 0, sweep: angles.α, tone: 'given', name: 'α' },
    { id: 'β', at: model.B, from: 180 - angles.β, sweep: angles.β, tone: 'given', name: 'β' },
    { id: 'γ', at: C, from: directionOf(C, model.A), sweep: angles.γ, tone: 'given', name: 'γ' },
  ]
}

export function angleSumLayout(model: AngleSumModel, angles: AngleSumAngles): AngleSumLayout {
  const C = apexOf(model.c, angles)
  const corners = [model.A, model.B, C]
  const lines: [Pt, Pt][] = [
    [model.A, model.B],
    [model.B, C],
    [C, model.A],
  ]
  const marks = layoutAngleMarks(angleSumSpecs(model, angles), { lines, boxes: [], points: corners })
  const names = placeNames(
    ['A', 'B', 'C'].map((name, i) => ({ name, at: corners[i] ?? C })),
    {
      lines,
      arcs: marks.flatMap(arcSegments),
      boxes: marks.flatMap((m) => (m.label ? [m.label] : [])),
      points: corners,
    },
  )
  return { C, marks, names }
}

// ---------------------------------------------------------------------------
// Texts

export const ANGLE_SUM_HINT = 'Ziehe C. Die Winkel rasten auf ganze Grad ein, ihre Summe bleibt 180°.'
export const ANGLE_SUM_KEYS = 'Pfeiltasten verschieben C, Pos1 stellt die Anfangslage wieder her.'
export const ANGLE_SUM_EDGE = 'C: Grenze erreicht.'

/** "α = 50°, β = 60°, γ = 70°" */
export function angleSumValueText(angles: AngleSumAngles): string {
  return ANGLE_SUM_NAMES.map((name) => `${name} = ${angles[name]}°`).join(', ')
}

/** "α + β + γ = 50° + 60° + 70° = 180°" */
export function angleSumLine(angles: AngleSumAngles): string {
  return `α + β + γ = ${ANGLE_SUM_NAMES.map((name) => `${angles[name]}°`).join(' + ')} = 180°`
}

/** "Das Dreieck ist spitzwinklig und gleichschenklig (α = β)." */
export function triangleKindText(angles: AngleSumAngles): string {
  const largest = ANGLE_SUM_NAMES.reduce((a, b) => (angles[b] > angles[a] ? b : a))
  const max = angles[largest]
  const byAngle = max === 90 ? `rechtwinklig (${largest} = 90°)` : max > 90 ? `stumpfwinklig (${largest} = ${max}°)` : 'spitzwinklig'
  const { α, β, γ } = angles
  const bySide =
    α === β && β === γ
      ? 'gleichseitig'
      : α === β
        ? 'gleichschenklig (α = β)'
        : β === γ
          ? 'gleichschenklig (β = γ)'
          : α === γ
            ? 'gleichschenklig (α = γ)'
            : null
  return `Das Dreieck ist ${byAngle}${bySide ? ` und ${bySide}` : ''}.`
}

export function angleSumTargetHint(target: AngleSumTarget): string {
  return `Ziel: Bringe ${target.angle} auf ${target.value}°.`
}

export function angleSumTargetReached(target: AngleSumTarget): string {
  return `Geschafft: ${target.angle} = ${target.value}°.`
}

/** "α = 52°, β = 60°, γ = 68°. Summe 180°. Das Dreieck ist spitzwinklig." plus "Geschafft …" */
export function angleSumAnnouncement(model: AngleSumModel, angles: AngleSumAngles): string {
  const parts = [`${angleSumValueText(angles)}. Summe 180°.`, triangleKindText(angles)]
  if (model.target && reachesTarget(model, angles)) parts.push(angleSumTargetReached(model.target))
  return parts.join(' ')
}

/** Accessible name of the drawing: "Dreieck ABC mit AB = 6 cm; A und B fest, C ziehbar." */
export function describeAngleSum(model: AngleSumModel): string {
  const c = String(model.c).replace('.', ',')
  return `Dreieck ABC mit AB = ${c} cm; A und B fest, C ziehbar`
}
