// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildAngleBisectorTask,
  buildEquilateralAngleTask,
  buildIsoscelesTask,
  buildMeasureAngleTask,
  buildSupplementaryTask,
  buildThirdAngleTask,
  buildVerticalAngleTask,
  constructionGenerators,
  createRng,
  pt,
  type ConstructionFigure,
  type Pt,
} from '../math'
import {
  angleArc,
  angleLabelString,
  angleLabelText,
  anglePaths,
  angleRadius,
  boxesOverlap,
  boxIsFree,
  directionsAt,
  equalTicks,
  isShownName,
  layoutAngleFigure,
  layoutAngleMarks,
  RIGHT_ANGLE_RADIUS,
  shapeToView,
  SMALL_ANGLE_RADIUS,
  ANGLE_RADIUS,
  type AngleFigureLayout,
  type TextBox,
} from '.'

const view = (p: Pt) => shapeToView([p.x, p.y])

const labels = (layout: AngleFigureLayout) => layout.marks.map((m) => (m.label ? angleLabelString(m.label) : null))

describe('angle marks', () => {
  it('label given angles with name and value, the angle asked for with "?", drawn ones not at all', () => {
    expect(angleLabelText({ tone: 'given', name: 'α', value: 50 })).toEqual({ letter: 'α', text: ' = 50°' })
    expect(angleLabelText({ tone: 'unknown', name: 'γ', value: 70 })).toEqual({ letter: 'γ', text: ' = ?' })
    expect(angleLabelText({ tone: 'given', name: 'β' })).toEqual({ letter: 'β', text: '' })
    expect(angleLabelText({ tone: 'given', value: 40 })).toEqual({ text: '40°' })
    expect(angleLabelText({ tone: 'drawn', name: 'α', value: 40 })).toBeNull()
  })

  it('draw small angles with a larger arc and right angles with a small arc and a dot', () => {
    expect(angleRadius(50)).toBe(ANGLE_RADIUS)
    expect(angleRadius(25)).toBe(SMALL_ANGLE_RADIUS)
    expect(angleRadius(90)).toBe(RIGHT_ANGLE_RADIUS)
    const right = angleArc({ id: 'r', at: pt(0, 0), from: 0, sweep: 90, tone: 'given' })
    expect(right.right).toBe(true)
    expect(right.dot?.x).toBeCloseTo(right.dot?.y ?? NaN, 9)
    expect(angleArc({ id: 'a', at: pt(0, 0), from: 0, sweep: 50, tone: 'given' }).dot).toBeNull()
  })

  it('turns an arc into SVG paths: counterclockwise on paper is sweep-flag 0, reflex angles take the large arc', () => {
    const right = angleArc({ id: 'r', at: pt(0, 0), from: 0, sweep: 90, tone: 'given' })
    expect(anglePaths(right, view)).toEqual({ sector: 'M 0 0 L 12 0 A 12 12 0 0 0 0 -12 Z', arc: 'M 12 0 A 12 12 0 0 0 0 -12' })
    const reflex = angleArc({ id: 'x', at: pt(0, 0), from: 0, sweep: 270, tone: 'unknown' })
    expect(anglePaths(reflex, view).arc).toBe('M 16 0 A 16 16 0 1 0 0 16')
  })

  it('puts equal-length ticks across the middle of a segment', () => {
    const [tick] = equalTicks([[pt(0, 0), pt(4, 0)]])
    expect(tick?.[0].x).toBeCloseTo(2, 9)
    expect(tick?.[1].x).toBeCloseTo(2, 9)
    expect(Math.abs((tick?.[0].y ?? 0) - (tick?.[1].y ?? 0))).toBeCloseTo(0.3, 9)
  })

  it('knows the lines leaving a vertex, also of a line through it', () => {
    const rounded = (lines: [Pt, Pt][]) => directionsAt(pt(0, 0), lines).map((d) => Math.round(d))
    expect(rounded([[pt(0, 0), pt(2, 0)], [pt(0, 0), pt(0, 3)]])).toEqual([0, 90])
    expect(rounded([[pt(-2, 0), pt(2, 0)], [pt(0, 0), pt(1, 1)]])).toEqual([0, 45, 180])
  })

  it('places a label inside its angle when there is room, behind the arc', () => {
    const [mark] = layoutAngleMarks(
      [{ id: 'a', at: pt(0, 0), from: 0, sweep: 120, tone: 'given', name: 'α', value: 120 }],
      { lines: [[pt(0, 0), pt(6, 0)], [pt(0, 0), pt(-3, 5.2)]], boxes: [], points: [] },
    )
    expect(mark?.label?.outside).toBe(false)
    expect(mark?.label && Math.hypot(mark.label.at.x, mark.label.at.y)).toBeGreaterThan(ANGLE_RADIUS)
  })

  it('never puts the label of a crossing angle into a neighbouring angle', () => {
    // A narrow angle of 20° between two crossing lines: the label goes beyond the ends of the legs.
    const lines: [Pt, Pt][] = [
      [pt(-3.5, 0), pt(3.5, 0)],
      [pt(-3.5 * Math.cos(Math.PI / 9), -3.5 * Math.sin(Math.PI / 9)), pt(3.5 * Math.cos(Math.PI / 9), 3.5 * Math.sin(Math.PI / 9))],
    ]
    const [mark] = layoutAngleMarks([{ id: 'a', at: pt(0, 0), from: 0, sweep: 20, tone: 'given', name: 'α', value: 20 }], {
      lines,
      boxes: [],
      points: [],
    })
    const at = mark?.label?.at
    if (!at) throw new Error('missing label')
    const direction = (Math.atan2(at.y, at.x) * 180) / Math.PI
    expect(direction).toBeGreaterThan(0)
    expect(direction).toBeLessThan(20)
  })
})

describe('angle figures', () => {
  it('describe and label a triangle of a calculation', () => {
    const layout = layoutAngleFigure(buildThirdAngleTask({ α: 50, β: 60 }).figure)
    expect(layout.description).toBe('Dreieck ABC. Winkel α bei A: 50°, Winkel β bei B: 60° und Winkel γ bei C gesucht.')
    expect(labels(layout)).toEqual(['α = 50°', 'β = 60°', 'γ = ?'])
    expect(layout.marks.map((m) => m.tone)).toEqual(['given', 'given', 'unknown'])
    expect(layout.points.map((p) => p.name).sort()).toEqual(['A', 'B', 'C'])
    expect(layout.points.every((p) => p.label !== null)).toBe(true)
  })

  it('mark a right angle with a dot and equal sides with ticks', () => {
    const right = layoutAngleFigure(buildThirdAngleTask({ α: 90, β: 35 }).figure)
    expect(right.marks[0]?.right).toBe(true)
    expect(right.marks[0]?.dot).not.toBeNull()
    const equilateral = layoutAngleFigure(buildEquilateralAngleTask('β').figure)
    expect(equilateral.ticks).toHaveLength(3)
    expect(equilateral.description).toBe('Dreieck ABC. Winkel β bei B gesucht. AB, BC und CA sind gleich lang.')
  })

  it('hide helper points and describe crossing lines', () => {
    const layout = layoutAngleFigure(buildVerticalAngleTask('α', 50, 'γ').figure)
    expect(isShownName('E1')).toBe(false)
    expect(layout.points.filter((p) => p.label).map((p) => p.name)).toEqual(['S'])
    expect(layout.description).toBe('Zwei Geraden durch S. Winkel α bei S: 50° und Winkel γ bei S gesucht.')
    expect(layoutAngleFigure(buildSupplementaryTask({ α: 50 }).figure).description).toBe(
      'Strecke RP und Strecke SQ. Winkel α bei S: 50° und Winkel β bei S gesucht.',
    )
  })

  it('draw a reflex angle to measure the long way round', () => {
    const layout = layoutAngleFigure(buildMeasureAngleTask(250, 30).figure)
    expect(layout.marks[0]?.sweep).toBeCloseTo(250, 6)
    expect(labels(layout)).toEqual(['α = ?'])
  })

  /** All label and name boxes of a figure. */
  function boxesOf(layout: AngleFigureLayout): TextBox[] {
    return [...layout.marks.flatMap((m) => (m.label ? [m.label] : [])), ...layout.points.flatMap((p) => (p.label ? [p.label] : []))]
  }

  function expectReadable(figure: ConstructionFigure, what: string) {
    const layout = layoutAngleFigure(figure)
    const boxes = boxesOf(layout)
    const free = { lines: layout.segments, arcs: [], boxes: [], points: [] }
    boxes.forEach((box, i) => {
      if (!boxIsFree(box, free)) throw new Error(`${what}: a label covers a line`)
      boxes.forEach((other, j) => {
        if (j > i && boxesOverlap(box, other)) throw new Error(`${what}: two labels overlap`)
      })
    })
  }

  it('keep labels and names off the lines and apart in all generated figures', () => {
    const rng = createRng(5)
    for (const topic of ['geometrie/winkel-und-dreiecke/winkelsumme', 'geometrie/winkel-und-dreiecke/winkel-messen'] as const) {
      for (let i = 0; i < 200; i++) {
        const task = constructionGenerators[topic](rng)
        expectReadable(task.figure, task.key)
      }
    }
    // Apex labels above the apex leave room for its name (failed before with γ = 90° above C).
    for (const apex of [20, 40, 90, 100, 140]) expectReadable(buildIsoscelesTask({ apex }).figure, `isosceles apex ${apex}`)
    for (const base of [20, 45, 85]) expectReadable(buildIsoscelesTask({ base }).figure, `isosceles base ${base}`)
    for (const value of [30, 70, 110, 150]) expectReadable(buildAngleBisectorTask(value, 40).figure, `bisector ${value}`)
    for (const value of [10, 89, 91, 170, 190, 350]) expectReadable(buildMeasureAngleTask(value, 75).figure, `measure ${value}`)
  })
})
