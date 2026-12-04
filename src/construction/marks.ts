import type { Pt } from '../math'
import {
  angleArc,
  arcPolyline,
  boxesOverlap,
  boxTouchesArea,
  equalTicks,
  layoutAngleMarks,
  segmentHitsRect,
  type AngleMarkLayout,
  type AngleMarkSpec,
  type TextBox,
} from '../shapes'
import { namedPoints, type BoardState, type Sheet } from './board'
import { clipLineToSheet, clipRayToSheet } from './snap'

/** Font size of point names on the board in SVG units (`.board-point text`); 1 cm = 20 units. */
const NAME_FONT = 15
const UNITS_PER_CM = 20
/** Offset of a name from its point in SVG units: to the right (or left) and up (or down). */
const NAME_DX = 8
const NAME_UP = 10
const NAME_DOWN = 13
/** Offsets of the other places: beside the point (x), above and below it (y). */
const NAME_SIDE = 9
const NAME_ABOVE = 14
const NAME_BELOW = 16
/** Centres of the places beyond an arc of radius 0,8 cm: diagonal, beside and above/below (SVG units). */
const FAR_DIAGONAL = 20
const FAR_SIDE = 24
const FAR_UPRIGHT = 28

/** Where the name of a point stands on the board: upper right, or to the left/below near the right/top edge. */
export function boardNamePlacement(at: Pt, sheet: Sheet): { left: boolean; below: boolean } {
  return { left: at.x >= sheet.width - 1, below: at.y >= sheet.height - 0.7 }
}

/** Text anchor of a name (`text-anchor` of `.board-point text`). */
export type NameAnchor = 'start' | 'middle' | 'end'

/** Offset of a name from its point in SVG units (x to the right, y down) and its text anchor. */
export interface BoardNamePlace {
  readonly dx: number
  readonly dy: number
  readonly anchor: NameAnchor
}

/** Offset of a name in SVG units (x to the right, y down), for the text anchor of `.board-point text`. */
export function boardNameOffset(at: Pt, sheet: Sheet): BoardNamePlace {
  const { left, below } = boardNamePlacement(at, sheet)
  return { dx: left ? -NAME_DX : NAME_DX, dy: below ? NAME_DOWN : -NAME_UP, anchor: left ? 'end' : 'start' }
}

/** Box of a name in cm for a given offset. */
export function boardNameBoxAt(name: string, at: Pt, place: BoardNamePlace): TextBox {
  const width = (name.length * NAME_FONT * 0.6) / UNITS_PER_CM
  const height = (NAME_FONT * 1.15) / UNITS_PER_CM
  const x = at.x + place.dx / UNITS_PER_CM
  const centre = place.anchor === 'start' ? x + width / 2 : place.anchor === 'end' ? x - width / 2 : x
  return { at: { x: centre, y: at.y - place.dy / UNITS_PER_CM }, width, height }
}

/** Estimated box of a point name at its default place (upper right) in cm. */
export function boardNameBox(name: string, at: Pt, sheet: Sheet): TextBox {
  return boardNameBoxAt(name, at, boardNameOffset(at, sheet))
}

/**
 * Places a name may take besides the default (upper right): the other
 * corners, then left and right, then above and below; then the same
 * directions further out, beyond the arc of an angle mark (a reflex angle
 * leaves no room close to its vertex).
 */
const NAME_SPOTS: readonly BoardNamePlace[] = [
  { dx: NAME_DX, dy: -NAME_UP, anchor: 'start' },
  { dx: -NAME_DX, dy: -NAME_UP, anchor: 'end' },
  { dx: NAME_DX, dy: NAME_DOWN, anchor: 'start' },
  { dx: -NAME_DX, dy: NAME_DOWN, anchor: 'end' },
  { dx: NAME_SIDE, dy: 0, anchor: 'start' },
  { dx: -NAME_SIDE, dy: 0, anchor: 'end' },
  { dx: 0, dy: -NAME_ABOVE, anchor: 'middle' },
  { dx: 0, dy: NAME_BELOW, anchor: 'middle' },
  { dx: FAR_DIAGONAL, dy: -FAR_DIAGONAL, anchor: 'middle' },
  { dx: -FAR_DIAGONAL, dy: -FAR_DIAGONAL, anchor: 'middle' },
  { dx: FAR_DIAGONAL, dy: FAR_DIAGONAL, anchor: 'middle' },
  { dx: -FAR_DIAGONAL, dy: FAR_DIAGONAL, anchor: 'middle' },
  { dx: FAR_SIDE, dy: 0, anchor: 'middle' },
  { dx: -FAR_SIDE, dy: 0, anchor: 'middle' },
  { dx: 0, dy: -FAR_UPRIGHT, anchor: 'middle' },
  { dx: 0, dy: FAR_UPRIGHT, anchor: 'middle' },
]
/** Clearance between a name and a line or an angle mark (cm). */
const NAME_PAD = 0.05
/** How far a name may reach beyond the sheet, into the margin of the drawing (cm). */
const NAME_MARGIN = 0.3

/** Sector of every angle mark (vertex and arc) as a closed polygon: names stay off it. */
function markSectors(state: BoardState): Pt[][] {
  return state.objects.flatMap((o) => {
    if (o.kind !== 'angle') return []
    const arc = angleArc({ id: o.id, at: o.at, from: o.from, sweep: o.sweep, tone: o.tone })
    return [[o.at, ...arcPolyline(arc.at, arc.radius, arc.from, arc.sweep)]]
  })
}

function onSheet(box: TextBox, sheet: Sheet): boolean {
  return (
    box.at.x - box.width / 2 >= -NAME_MARGIN &&
    box.at.x + box.width / 2 <= sheet.width + NAME_MARGIN &&
    box.at.y - box.height / 2 >= -NAME_MARGIN &&
    box.at.y + box.height / 2 <= sheet.height + NAME_MARGIN
  )
}

/**
 * Where the name of every named point stands (by object id): at the default
 * place (upper right) if no line, angle mark or earlier name is there, else
 * at the first free place of NAME_SPOTS; if none is free, at the default.
 */
export function boardNamePlaces(state: BoardState): Map<string, BoardNamePlace> {
  const lines = sheetLines(state)
  const sectors = markSectors(state)
  const placed: TextBox[] = []
  const places = new Map<string, BoardNamePlace>()
  for (const point of namedPoints(state)) {
    const fallback = boardNameOffset(point.at, state.sheet)
    const free = (place: BoardNamePlace): boolean => {
      const box = boardNameBoxAt(point.name, point.at, place)
      if (!onSheet(box, state.sheet)) return false
      const rect = {
        minX: box.at.x - box.width / 2 - NAME_PAD,
        maxX: box.at.x + box.width / 2 + NAME_PAD,
        minY: box.at.y - box.height / 2 - NAME_PAD,
        maxY: box.at.y + box.height / 2 + NAME_PAD,
      }
      if (lines.some(([p, q]) => segmentHitsRect(p, q, rect))) return false
      if (sectors.some((sector) => boxTouchesArea(box, sector, NAME_PAD))) return false
      return !placed.some((other) => boxesOverlap(box, other, NAME_PAD))
    }
    const place = [fallback, ...NAME_SPOTS].find(free) ?? fallback
    places.set(point.id, place)
    placed.push(boardNameBoxAt(point.name, point.at, place))
  }
  return places
}

/** Boxes of all point names as placed by `boardNamePlaces` (cm). */
export function boardNameBoxes(state: BoardState): TextBox[] {
  const places = boardNamePlaces(state)
  return namedPoints(state).map((p) => boardNameBoxAt(p.name, p.at, places.get(p.id) ?? boardNameOffset(p.at, state.sheet)))
}

/** Lines on the sheet (segments, and lines and rays cut at the edge) for the placement of labels. */
function sheetLines(state: BoardState): (readonly [Pt, Pt])[] {
  return state.objects.flatMap((o): (readonly [Pt, Pt])[] => {
    switch (o.kind) {
      case 'segment':
        return [[o.from, o.to]]
      case 'line': {
        const ends = clipLineToSheet(o.through[0], o.through[1], state.sheet)
        return ends ? [ends] : []
      }
      case 'ray': {
        const ends = clipRayToSheet(o.origin, o.direction, state.sheet)
        return ends ? [ends] : []
      }
      default:
        return []
    }
  })
}

/**
 * Angle marks and equal ticks on the board: arcs of the given marks ("α =
 * 70°", "α = ?") with their labels placed off the lines and names, and the
 * unlabelled arcs drawn with the set square.
 */
export function boardMarks(state: BoardState): { marks: AngleMarkLayout[]; ticks: [Pt, Pt][] } {
  const specs = state.objects.flatMap((o): AngleMarkSpec[] =>
    o.kind === 'angle'
      ? [{ id: o.id, at: o.at, from: o.from, sweep: o.sweep, tone: o.tone, name: o.name, value: o.value }]
      : [],
  )
  const points = namedPoints(state)
  const marks = layoutAngleMarks(specs, {
    lines: sheetLines(state),
    boxes: boardNameBoxes(state),
    points: points.map((p) => p.at),
  })
  const ticks = state.objects.flatMap((o) => (o.kind === 'equal' ? equalTicks(o.segments) : []))
  return { marks, ticks }
}
