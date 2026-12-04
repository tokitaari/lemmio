import {
  ccwAngle,
  degreesText,
  directionOf,
  EPS_ANGLE,
  normalizeDegrees,
  polarPoint,
  samePoint,
  type AngleName,
  type ConstructionFigure,
  type Pt,
} from '../math'
import { SHAPE_FONT, SHAPE_UNIT, type ShapeBounds } from './shapes'

// ---------------------------------------------------------------------------
// Sizes in cm

/** Radius of an angle mark (Winkelbogen). */
export const ANGLE_RADIUS = 0.8
/** Angles below SMALL_ANGLE get a larger arc, so that the arc stays visible. */
export const SMALL_ANGLE = 40
export const SMALL_ANGLE_RADIUS = 1.2
/** A right angle: a smaller arc with a dot (German school convention). */
export const RIGHT_ANGLE_RADIUS = 0.6
/** Half length of an equal-length tick (Gleichheitsstrich). */
export const TICK_HALF = 0.15

/** Estimated text box of the labels (same font as the figures of the geometry topic). */
const CHAR_WIDTH = (SHAPE_FONT * 0.56) / SHAPE_UNIT
const LINE_HEIGHT = (SHAPE_FONT * 1.15) / SHAPE_UNIT

/** Gap between an arc and its label, a point and its name; clearance in collision tests; radius of a point dot. */
const LABEL_GAP = 0.15
const NAME_GAPS = [0.12, 0.35, 0.6, 0.9] as const
const PAD = 0.05
const POINT_RADIUS = 0.12
/** Distances of label candidates along the bisector (inside, near) and beyond the vertex (outside). */
const INSIDE_STEPS = 8
const OUTSIDE_STEPS = 7
/**
 * Beyond the vertex the label leaves room for the vertex name, which wants
 * the same direction (away from both legs): a name box reaches at most
 * about 0,96 cm from its point there, so the label starts 1,1 cm out.
 * Closer, the name of an apex could find no free place (e.g. the apex C of
 * an isosceles triangle with the label "γ = 90°" right above it).
 */
const OUTSIDE_GAP = 1.1
/** Far candidates along the bisector reach 4 cm behind the arc (beyond the legs of a small figure). */
const FAR_STEPS = 21
const STEP = 0.2
const RING_GAPS = [0.25, 0.6, 1, 1.5] as const
/** Frame around a static figure. */
const FRAME = 0.25

// ---------------------------------------------------------------------------
// Types

/**
 * Colour of an angle mark: `given` (known value, pink), `unknown` (the angle
 * asked for, accent and bold), `drawn` (drawn by the learner with the set
 * square: accent, no label).
 */
export type AngleTone = 'given' | 'unknown' | 'drawn'

/**
 * An angle mark to lay out: at `at`, from the direction `from` (degrees,
 * counterclockwise from "to the right") counterclockwise through `sweep`
 * degrees (0 < sweep < 360, reflex allowed).
 */
export interface AngleMarkSpec {
  readonly id: string
  readonly at: Pt
  readonly from: number
  readonly sweep: number
  readonly tone: AngleTone
  readonly name?: AngleName
  /** Value in degrees, shown for given angles ("α = 50°"). */
  readonly value?: number
}

/** A horizontal text box in cm; `at` is its centre. */
export interface TextBox {
  readonly at: Pt
  readonly width: number
  readonly height: number
}

/** Label of an angle: `letter` (e.g. "α") and `text` (" = 50°", " = ?"). */
export interface AngleLabelLayout extends TextBox {
  readonly letter?: string
  readonly text: string
  /** True if the label stands outside the angle (no room inside). */
  readonly outside: boolean
}

export interface AngleMarkLayout {
  readonly id: string
  readonly tone: AngleTone
  readonly at: Pt
  readonly from: number
  readonly sweep: number
  readonly radius: number
  readonly right: boolean
  /** Ends of the arc. */
  readonly start: Pt
  readonly end: Pt
  /** Dot of a right angle, else null. */
  readonly dot: Pt | null
  readonly label: AngleLabelLayout | null
}

/** What labels must not cover: lines of the figure, arcs, other labels and point dots. */
export interface LabelObstacles {
  /** Segments of the figure; a label is also not placed behind one (seen from its vertex or point). */
  readonly lines: readonly (readonly [Pt, Pt])[]
  readonly arcs: readonly (readonly [Pt, Pt])[]
  readonly boxes: readonly TextBox[]
  readonly points: readonly Pt[]
  /**
   * Filled regions (closed polygons, e.g. the torn corners of `tear-corners`):
   * a label may neither cross nor lie inside one. Their edges are no sight
   * lines, so a label may stand behind one.
   */
  readonly areas?: readonly (readonly Pt[])[]
}

// ---------------------------------------------------------------------------
// Angle marks

export function isRightAngle(sweep: number): boolean {
  return Math.abs(sweep - 90) <= EPS_ANGLE
}

/** Radius of the arc of an angle of `sweep` degrees. */
export function angleRadius(sweep: number): number {
  if (isRightAngle(sweep)) return RIGHT_ANGLE_RADIUS
  return sweep < SMALL_ANGLE ? SMALL_ANGLE_RADIUS : ANGLE_RADIUS
}

/** Label of a mark: "α = 50°", "γ = ?", "α", "50°"; null for drawn marks or without name and value. */
export function angleLabelText(spec: Pick<AngleMarkSpec, 'tone' | 'name' | 'value'>): { letter?: string; text: string } | null {
  if (spec.tone === 'drawn') return null
  if (spec.tone === 'unknown') return spec.name ? { letter: spec.name, text: ' = ?' } : { text: '?' }
  if (spec.name && spec.value !== undefined) return { letter: spec.name, text: ` = ${degreesText(spec.value)}` }
  if (spec.name) return { letter: spec.name, text: '' }
  if (spec.value !== undefined) return { text: degreesText(spec.value) }
  return null
}

/** Estimated size of a text of `chars` characters in cm. */
export function textSize(chars: number): { width: number; height: number } {
  return { width: chars * CHAR_WIDTH, height: LINE_HEIGHT }
}

/** Points along an arc, at most 10° apart (for collision tests and bounds). */
export function arcPolyline(at: Pt, radius: number, from: number, sweep: number): Pt[] {
  const steps = Math.max(2, Math.ceil(sweep / 10))
  return Array.from({ length: steps + 1 }, (_, i) => polarPoint(at, radius, from + (sweep * i) / steps))
}

function pairs(points: readonly Pt[]): [Pt, Pt][] {
  const result: [Pt, Pt][] = []
  for (let i = 1; i < points.length; i++) {
    const p = points[i - 1]
    const q = points[i]
    if (p && q) result.push([p, q])
  }
  return result
}

/** The arc of a mark as short segments (an obstacle for labels). */
export function arcSegments(mark: Pick<AngleMarkLayout, 'at' | 'radius' | 'from' | 'sweep'>): [Pt, Pt][] {
  return pairs(arcPolyline(mark.at, mark.radius, mark.from, mark.sweep))
}

/** Arc of a mark without its label. */
export function angleArc(spec: AngleMarkSpec): Omit<AngleMarkLayout, 'label'> {
  const sweep = Math.min(359.9, Math.max(0.1, spec.sweep))
  const right = isRightAngle(sweep)
  const radius = angleRadius(sweep)
  return {
    id: spec.id,
    tone: spec.tone,
    at: spec.at,
    from: normalizeDegrees(spec.from),
    sweep,
    radius,
    right,
    start: polarPoint(spec.at, radius, spec.from),
    end: polarPoint(spec.at, radius, spec.from + sweep),
    dot: right ? polarPoint(spec.at, radius * 0.45, spec.from + 45) : null,
  }
}

// ---------------------------------------------------------------------------
// Collision tests

interface Rect {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

function rectOf(box: TextBox, pad = 0): Rect {
  return {
    minX: box.at.x - box.width / 2 - pad,
    maxX: box.at.x + box.width / 2 + pad,
    minY: box.at.y - box.height / 2 - pad,
    maxY: box.at.y + box.height / 2 + pad,
  }
}

/** True if the segment p–q touches the rectangle (Liang–Barsky). */
export function segmentHitsRect(p: Pt, q: Pt, rect: Rect): boolean {
  const dx = q.x - p.x
  const dy = q.y - p.y
  let t0 = 0
  let t1 = 1
  const edges: [number, number][] = [
    [-dx, p.x - rect.minX],
    [dx, rect.maxX - p.x],
    [-dy, p.y - rect.minY],
    [dy, rect.maxY - p.y],
  ]
  for (const [d, room] of edges) {
    if (Math.abs(d) < 1e-12) {
      if (room < 0) return false
      continue
    }
    const t = room / d
    if (d < 0) t0 = Math.max(t0, t)
    else t1 = Math.min(t1, t)
    if (t0 > t1) return false
  }
  return true
}

function cross(o: Pt, a: Pt, b: Pt): number {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/** True if the segments a–b and c–d meet (touching counts). */
export function segmentsMeet(a: Pt, b: Pt, c: Pt, d: Pt): boolean {
  const d1 = cross(c, d, a)
  const d2 = cross(c, d, b)
  const d3 = cross(a, b, c)
  const d4 = cross(a, b, d)
  const eps = 1e-12
  if (((d1 > eps && d2 < -eps) || (d1 < -eps && d2 > eps)) && ((d3 > eps && d4 < -eps) || (d3 < -eps && d4 > eps))) return true
  const within = (p: Pt, q: Pt, r: Pt) =>
    Math.min(p.x, q.x) - eps <= r.x && r.x <= Math.max(p.x, q.x) + eps && Math.min(p.y, q.y) - eps <= r.y && r.y <= Math.max(p.y, q.y) + eps
  if (Math.abs(d1) <= eps && within(c, d, a)) return true
  if (Math.abs(d2) <= eps && within(c, d, b)) return true
  if (Math.abs(d3) <= eps && within(a, b, c)) return true
  if (Math.abs(d4) <= eps && within(a, b, d)) return true
  return false
}

export function boxesOverlap(a: TextBox, b: TextBox, pad = 0): boolean {
  const r = rectOf(a, pad)
  const s = rectOf(b)
  return r.minX < s.maxX && s.minX < r.maxX && r.minY < s.maxY && s.minY < r.maxY
}

/** True if `p` lies inside the closed polygon (even–odd rule). */
export function pointInPolygon(p: Pt, polygon: readonly Pt[]): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]
    const b = polygon[j]
    if (!a || !b) continue
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}

function rectTouchesArea(rect: Rect, area: readonly Pt[]): boolean {
  for (let i = 0; i < area.length; i++) {
    const p = area[i]
    const q = area[(i + 1) % area.length]
    if (p && q && segmentHitsRect(p, q, rect)) return true
  }
  return pointInPolygon({ x: (rect.minX + rect.maxX) / 2, y: (rect.minY + rect.maxY) / 2 }, area)
}

/** True if the box (grown by `pad`) crosses the closed polygon `area` or lies inside it. */
export function boxTouchesArea(box: TextBox, area: readonly Pt[], pad = 0): boolean {
  return rectTouchesArea(rectOf(box, pad), area)
}

/** True if the box covers no line, arc, area, other box or point dot. */
export function boxIsFree(box: TextBox, obstacles: LabelObstacles): boolean {
  const rect = rectOf(box, PAD)
  if (obstacles.lines.some(([p, q]) => segmentHitsRect(p, q, rect))) return false
  if (obstacles.arcs.some(([p, q]) => segmentHitsRect(p, q, rect))) return false
  if (obstacles.areas?.some((area) => rectTouchesArea(rect, area))) return false
  if (obstacles.boxes.some((other) => boxesOverlap(box, other, PAD))) return false
  const dots = rectOf(box, POINT_RADIUS)
  return !obstacles.points.some((p) => p.x > dots.minX && p.x < dots.maxX && p.y > dots.minY && p.y < dots.maxY)
}

/** Centre of a box whose nearest edge lies `gap` away from `anchor` in `direction` (degrees). */
export function boxAt(anchor: Pt, direction: number, gap: number, width: number, height: number): Pt {
  const radians = (direction * Math.PI) / 180
  const ux = Math.cos(radians)
  const uy = Math.sin(radians)
  const reach = Math.abs(ux) * (width / 2) + Math.abs(uy) * (height / 2)
  return { x: anchor.x + ux * (gap + reach), y: anchor.y + uy * (gap + reach) }
}

/** True if no line of the figure lies between `from` (a vertex or point) and the label at `to`. */
function inSight(from: Pt, direction: number, to: Pt, lines: LabelObstacles['lines']): boolean {
  const start = polarPoint(from, 0.05, direction)
  return !lines.some(([p, q]) => segmentsMeet(start, to, p, q))
}

interface Candidate {
  direction: number
  gap: number
  outside: boolean
}

/**
 * The first candidate whose box is free and in sight of `anchor`; the first
 * candidate if none is (a label is never left out).
 */
function place(anchor: Pt, size: { width: number; height: number }, candidates: readonly Candidate[], obstacles: LabelObstacles): { at: Pt; outside: boolean } {
  for (const c of candidates) {
    const at = boxAt(anchor, c.direction, c.gap, size.width, size.height)
    if (boxIsFree({ at, ...size }, obstacles) && inSight(anchor, c.direction, at, obstacles.lines)) return { at, outside: c.outside }
  }
  const first = candidates[0]
  if (!first) return { at: anchor, outside: false }
  return { at: boxAt(anchor, first.direction, first.gap, size.width, size.height), outside: first.outside }
}

/**
 * Directions (degrees) of the lines that leave the vertex `at`: one for a
 * segment that ends there, two for a segment through it; sorted.
 */
export function directionsAt(at: Pt, lines: LabelObstacles['lines']): number[] {
  const found: number[] = []
  const add = (d: number) => {
    if (!found.some((e) => Math.abs(ccwAngle(e, d)) < 0.5 || 360 - ccwAngle(e, d) < 0.5)) found.push(normalizeDegrees(d))
  }
  for (const [p, q] of lines) {
    if (samePoint(p, at)) add(directionOf(at, q))
    else if (samePoint(q, at)) add(directionOf(at, p))
    else if (onSegment(at, p, q)) {
      add(directionOf(at, p))
      add(directionOf(at, q))
    }
  }
  return found.sort((a, b) => a - b)
}

/**
 * True if a label of the angle may stand in `direction` from the vertex:
 * inside its own angle, or in an open region between the lines at the vertex
 * (180° or more, e.g. outside a triangle). Never in a neighbouring angle,
 * e.g. between two crossing lines, where it would name the wrong angle.
 */
function allowedDirection(arc: Omit<AngleMarkLayout, 'label'>, direction: number, around: readonly number[]): boolean {
  if (ccwAngle(arc.from, direction) < arc.sweep) return true
  if (around.length < 2) return true
  for (let i = 0; i < around.length; i++) {
    const start = around[i] ?? 0
    const end = around[(i + 1) % around.length] ?? 0
    const width = ccwAngle(start, end) || 360
    if (ccwAngle(start, direction) < width) return width >= 180 - EPS_ANGLE
  }
  return false
}

/**
 * Label candidates of an angle, in order of preference: along the bisector
 * just behind the arc; beyond the vertex (opposite the bisector); further out
 * along the bisector (beyond short legs); then all around the vertex. Places
 * in a neighbouring angle are left out.
 */
function angleCandidates(arc: Omit<AngleMarkLayout, 'label'>, lines: LabelObstacles['lines']): Candidate[] {
  const bisector = arc.from + arc.sweep / 2
  const around = directionsAt(arc.at, lines)
  const inside = (k: number): Candidate => ({ direction: bisector, gap: arc.radius + LABEL_GAP + k * STEP, outside: false })
  const list: Candidate[] = []
  for (let k = 0; k < INSIDE_STEPS; k++) list.push(inside(k))
  for (let k = 0; k < OUTSIDE_STEPS; k++) list.push({ direction: bisector + 180, gap: OUTSIDE_GAP + k * STEP, outside: true })
  for (let k = INSIDE_STEPS; k < FAR_STEPS; k++) list.push(inside(k))
  for (const gap of RING_GAPS) {
    for (let off = 15; off <= 165; off += 15) {
      for (const sign of [1, -1]) {
        const direction = bisector + 180 + sign * off
        const within = ccwAngle(arc.from, direction) < arc.sweep
        list.push({ direction, gap: within ? Math.max(gap, arc.radius + LABEL_GAP) : gap, outside: !within })
      }
    }
  }
  return list.filter((c) => allowedDirection(arc, c.direction, around))
}

/**
 * Lays out angle marks: arcs first, then the labels one after the other, each
 * where it covers neither the lines nor the arcs nor the labels before it.
 * `base` holds what is already drawn (lines, point dots, names).
 */
export function layoutAngleMarks(specs: readonly AngleMarkSpec[], base: Omit<LabelObstacles, 'arcs'>): AngleMarkLayout[] {
  const arcs = specs.map(angleArc)
  const boxes: TextBox[] = [...base.boxes]
  const obstacles = (): LabelObstacles => ({ lines: base.lines, arcs: arcs.flatMap(arcSegments), boxes, points: base.points })
  return arcs.map((arc, i) => {
    const spec = specs[i]
    const text = spec ? angleLabelText(spec) : null
    if (!text) return { ...arc, label: null }
    const size = textSize((text.letter?.length ?? 0) + text.text.length)
    const { at, outside } = place(arc.at, size, angleCandidates(arc, base.lines), obstacles())
    const label: AngleLabelLayout = { ...text, at, ...size, outside }
    boxes.push(label)
    return { ...arc, label }
  })
}

/** Equal-length ticks: a short stroke across the middle of each segment. */
export function equalTicks(segments: readonly (readonly [Pt, Pt])[]): [Pt, Pt][] {
  return segments.map(([p, q]): [Pt, Pt] => {
    const mid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }
    const across = directionOf(p, q) + 90
    return [polarPoint(mid, TICK_HALF, across), polarPoint(mid, -TICK_HALF, across)]
  })
}

/** SVG path of the filled sector and of the arc alone, for a view mapping cm → SVG units (y down). */
export function anglePaths(
  mark: Pick<AngleMarkLayout, 'at' | 'radius' | 'sweep' | 'start' | 'end'>,
  toView: (p: Pt) => { x: number; y: number },
  unit = SHAPE_UNIT,
): { sector: string; arc: string } {
  const r = (v: number) => Math.round(v * 100) / 100 + 0
  const c = toView(mark.at)
  const s = toView(mark.start)
  const e = toView(mark.end)
  const radius = r(mark.radius * unit)
  const large = mark.sweep > 180 ? 1 : 0
  // y points down in SVG: counterclockwise on paper is sweep-flag 0.
  const arc = `A ${radius} ${radius} 0 ${large} 0 ${r(e.x)} ${r(e.y)}`
  return {
    sector: `M ${r(c.x)} ${r(c.y)} L ${r(s.x)} ${r(s.y)} ${arc} Z`,
    arc: `M ${r(s.x)} ${r(s.y)} ${arc}`,
  }
}

/** The whole text of a label, e.g. "α = 50°". */
export function angleLabelString(label: Pick<AngleLabelLayout, 'letter' | 'text'>): string {
  return `${label.letter ?? ''}${label.text}`
}

// ---------------------------------------------------------------------------
// Static figures of the angle topic

/** Names shown in a figure: single capital letters (A, B, C, S, P, …); helper points such as E1 stay unnamed. */
export function isShownName(name: string): boolean {
  return /^[A-Z]$/.test(name)
}

export interface FigurePointLayout {
  readonly name: string
  readonly at: Pt
  /** Box of the name; null for helper points without a name or dot. */
  readonly label: TextBox | null
}

/** Everything needed to draw a `ConstructionFigure`; coordinates in cm, y up. */
export interface AngleFigureLayout {
  readonly segments: readonly (readonly [Pt, Pt])[]
  readonly points: readonly FigurePointLayout[]
  readonly marks: readonly AngleMarkLayout[]
  readonly ticks: readonly (readonly [Pt, Pt])[]
  readonly bounds: ShapeBounds
  /** German description for assistive technology. */
  readonly description: string
}

function pointOf(figure: ConstructionFigure, name: string): Pt {
  const p = figure.points[name]
  if (!p) throw new RangeError(`No point ${name}`)
  return p
}

/** Angle marks of a figure: directions from the named points; given values pink, the angle asked for in accent. */
export function figureAngleSpecs(figure: ConstructionFigure): AngleMarkSpec[] {
  return figure.angles.map((mark, i): AngleMarkSpec => {
    const at = pointOf(figure, mark.at)
    const from = directionOf(at, pointOf(figure, mark.from))
    const sweep = ccwAngle(from, directionOf(at, pointOf(figure, mark.to)))
    return {
      id: `${mark.name}-${i}`,
      at,
      from,
      sweep: sweep > EPS_ANGLE ? sweep : mark.value,
      tone: mark.given ? 'given' : 'unknown',
      name: mark.name,
      value: mark.value,
    }
  })
}

/** Preferred direction of a point's name: away from the segments that end in it (upper right if none). */
function nameDirection(at: Pt, lines: readonly (readonly [Pt, Pt])[]): number {
  let sx = 0
  let sy = 0
  for (const [p, q] of lines) {
    const other = samePoint(p, at) ? q : samePoint(q, at) ? p : null
    if (!other) continue
    const d = (directionOf(at, other) * Math.PI) / 180
    sx += Math.cos(d)
    sy += Math.sin(d)
  }
  if (Math.hypot(sx, sy) < 0.3) return 45
  return normalizeDegrees((Math.atan2(-sy, -sx) * 180) / Math.PI)
}

function nameCandidates(direction: number): Candidate[] {
  const list: Candidate[] = []
  for (const gap of NAME_GAPS) {
    list.push({ direction, gap, outside: true })
    for (let off = 20; off <= 180; off += 20) {
      list.push({ direction: direction + off, gap, outside: true })
      if (off < 180) list.push({ direction: direction - off, gap, outside: true })
    }
  }
  return list
}

/**
 * Places point names: away from their segments if that is free, else the
 * nearest free direction around the point.
 */
export function placeNames(
  names: readonly { name: string; at: Pt }[],
  obstacles: LabelObstacles,
): TextBox[] {
  const boxes: TextBox[] = []
  for (const { name, at } of names) {
    const size = textSize(name.length)
    const { at: centre } = place(at, size, nameCandidates(nameDirection(at, obstacles.lines)), {
      ...obstacles,
      boxes: [...obstacles.boxes, ...boxes],
      points: obstacles.points.filter((p) => !samePoint(p, at)),
    })
    boxes.push({ at: centre, ...size })
  }
  return boxes
}

/**
 * Layout of a static figure of the angle topic (calculations, measuring,
 * examples): segments, named points with names outside, angle marks with
 * labels, equal-length ticks. The angle labels are placed first; the names
 * give way to them.
 */
export function layoutAngleFigure(figure: ConstructionFigure): AngleFigureLayout {
  const segments = figure.segments.map(([p, q]) => [pointOf(figure, p), pointOf(figure, q)] as const)
  const shown = Object.entries(figure.points)
    .filter(([name]) => isShownName(name))
    .map(([name, at]) => ({ name, at }))
  const dots = shown.map((p) => p.at)
  const ticks = equalTicks(figure.equal.map(([p, q]) => [pointOf(figure, p), pointOf(figure, q)] as const))
  const marks = layoutAngleMarks(figureAngleSpecs(figure), { lines: [...segments, ...ticks], boxes: [], points: dots })
  const nameBoxes = placeNames(shown, {
    lines: [...segments, ...ticks],
    arcs: marks.flatMap(arcSegments),
    boxes: marks.flatMap((m) => (m.label ? [m.label] : [])),
    points: dots,
  })
  const points: FigurePointLayout[] = Object.entries(figure.points).map(([name, at]) => {
    const index = shown.findIndex((p) => p.name === name)
    return { name, at, label: index >= 0 ? (nameBoxes[index] ?? null) : null }
  })
  const extent: Pt[] = [
    ...segments.flat(),
    ...dots,
    ...marks.flatMap((m) => arcPolyline(m.at, m.radius, m.from, m.sweep)),
    ...ticks.flat(),
  ]
  const boxes = [...marks.flatMap((m) => (m.label ? [m.label] : [])), ...nameBoxes]
  return { segments, points, marks, ticks, bounds: boundsOfAll(extent, boxes), description: describeAngleFigure(figure) }
}

function boundsOfAll(points: readonly Pt[], boxes: readonly TextBox[]): ShapeBounds {
  const xs = points.map((p) => p.x)
  const ys = points.map((p) => p.y)
  for (const box of boxes) {
    const rect = rectOf(box)
    xs.push(rect.minX, rect.maxX)
    ys.push(rect.minY, rect.maxY)
  }
  if (xs.length === 0) return { minX: -FRAME, minY: -FRAME, maxX: FRAME, maxY: FRAME }
  return {
    minX: Math.min(...xs) - FRAME,
    minY: Math.min(...ys) - FRAME,
    maxX: Math.max(...xs) + FRAME,
    maxY: Math.max(...ys) + FRAME,
  }
}

/** "a, b und c" */
function joinList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

const TRIANGLE_SIDES = ['AB', 'BC', 'CA'] as const

function segmentName(figure: ConstructionFigure, [p, q]: readonly [string, string]): string {
  if (isShownName(p) && isShownName(q)) return `Strecke ${p}${q}`
  const a = pointOf(figure, p)
  const b = pointOf(figure, q)
  const through = Object.entries(figure.points).find(
    ([name, at]) => isShownName(name) && onSegment(at, a, b) && !samePoint(at, a) && !samePoint(at, b),
  )
  return through ? `Gerade durch ${through[0]}` : 'Strecke'
}

/** True if `p` lies on the segment a–b (up to 1e-6 cm). */
function onSegment(p: Pt, a: Pt, b: Pt): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const length2 = dx * dx + dy * dy
  if (length2 < 1e-18) return samePoint(p, a)
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / length2))
  return Math.hypot(a.x + t * dx - p.x, a.y + t * dy - p.y) < 1e-6
}

/** "Gerade durch S" twice in a row → "zwei Geraden durch S". */
function collapse(names: readonly string[]): string[] {
  const result: string[] = []
  for (const name of names) {
    if (name.startsWith('Gerade durch ') && result.at(-1) === name) {
      result[result.length - 1] = `zwei Geraden durch ${name.slice('Gerade durch '.length)}`
    } else {
      result.push(name)
    }
  }
  return result
}

function sameSegment(a: readonly [string, string], b: string): boolean {
  return a[0] + a[1] === b || a[1] + a[0] === b
}

/**
 * German description, e.g. "Dreieck ABC. Winkel α bei A: 50°, Winkel β bei
 * B: 60° und Winkel γ bei C gesucht." or "Strecke SP und Strecke SQ. Winkel α
 * bei S gesucht."
 */
export function describeAngleFigure(figure: ConstructionFigure): string {
  const isTriangle = TRIANGLE_SIDES.every((side) => figure.segments.some((s) => sameSegment(s, side)))
  const rest = figure.segments.filter((s) => !isTriangle || !TRIANGLE_SIDES.some((side) => sameSegment(s, side)))
  const parts: string[] = []
  if (isTriangle) parts.push('Dreieck ABC')
  if (rest.length > 0) parts.push(joinList(collapse(rest.map((s) => segmentName(figure, s)))))
  if (parts.length === 0) {
    const names = Object.keys(figure.points).filter(isShownName)
    parts.push(names.length > 0 ? `Punkte ${joinList(names)}` : 'Leere Figur')
  }
  const first = parts.join(' mit ')
  let text = `${first.charAt(0).toUpperCase()}${first.slice(1)}.`
  if (figure.angles.length > 0) {
    const angles = figure.angles.map((a) => `Winkel ${a.name} bei ${a.at}${a.given ? `: ${degreesText(a.value)}` : ' gesucht'}`)
    text += ` ${joinList(angles)}.`
  }
  if (figure.equal.length > 1) text += ` ${joinList(figure.equal.map(([p, q]) => `${p}${q}`))} sind gleich lang.`
  return text
}
