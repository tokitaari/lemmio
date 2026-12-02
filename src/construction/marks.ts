import type { Pt } from '../math'
import { equalTicks, layoutAngleMarks, type AngleMarkLayout, type AngleMarkSpec, type TextBox } from '../shapes'
import { namedPoints, type BoardState, type Sheet } from './board'
import { clipLineToSheet, clipRayToSheet } from './snap'

/** Font size of point names on the board in SVG units (`.board-point text`); 1 cm = 20 units. */
const NAME_FONT = 15
const UNITS_PER_CM = 20
/** Offset of a name from its point in SVG units: to the right (or left) and up (or down). */
const NAME_DX = 8
const NAME_UP = 10
const NAME_DOWN = 13

/** Where the name of a point stands on the board: upper right, or to the left/below near the right/top edge. */
export function boardNamePlacement(at: Pt, sheet: Sheet): { left: boolean; below: boolean } {
  return { left: at.x >= sheet.width - 1, below: at.y >= sheet.height - 0.7 }
}

/** Offset of a name in SVG units (x to the right, y down), for the text anchor of `.board-point text`. */
export function boardNameOffset(at: Pt, sheet: Sheet): { dx: number; dy: number; anchor: 'start' | 'end' } {
  const { left, below } = boardNamePlacement(at, sheet)
  return { dx: left ? -NAME_DX : NAME_DX, dy: below ? NAME_DOWN : -NAME_UP, anchor: left ? 'end' : 'start' }
}

/** Estimated box of a point name on the board in cm (an obstacle for angle labels). */
export function boardNameBox(name: string, at: Pt, sheet: Sheet): TextBox {
  const { dx, dy, anchor } = boardNameOffset(at, sheet)
  const width = (name.length * NAME_FONT * 0.6) / UNITS_PER_CM
  const height = (NAME_FONT * 1.15) / UNITS_PER_CM
  const startX = at.x + dx / UNITS_PER_CM
  return {
    at: { x: anchor === 'start' ? startX + width / 2 : startX - width / 2, y: at.y - dy / UNITS_PER_CM },
    width,
    height,
  }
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
    boxes: points.map((p) => boardNameBox(p.name, p.at, state.sheet)),
    points: points.map((p) => p.at),
  })
  const ticks = state.objects.flatMap((o) => (o.kind === 'equal' ? equalTicks(o.segments) : []))
  return { marks, ticks }
}
