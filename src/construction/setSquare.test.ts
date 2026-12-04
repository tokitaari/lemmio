// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildAngleBisectorTask,
  buildDrawAngleTask,
  buildMeasureAngleTask,
  checkDrawnAngle,
  polarPoint,
  pt,
  type ConstructionTask,
  type Pt,
} from '../math'
import { angleLabelString, angleRadius, arcPolyline, boxTouchesArea, segmentHitsRect } from '../shapes'
import {
  alignments,
  alignText,
  applyDraft,
  boardMarks,
  boardNameBoxes,
  boardNameOffset,
  boardNamePlaces,
  createBoard,
  crossings,
  drawnObjects,
  firstRotation,
  keyStep,
  legsAt,
  lensTicks,
  markText,
  markToward,
  readingText,
  rotationToward,
  snapPoints,
  squareDraft,
  squareZone,
  undoChange,
  type BoardCursor,
  type BoardKey,
  type BoardState,
  type SetSquareMode,
} from '.'
import { objectText } from './texts'

/** Runs keys with the set square like the board does: drafts are drawn, messages collected. */
function press(
  state: BoardState,
  cursor: BoardCursor,
  keys: readonly BoardKey[],
  mode: SetSquareMode = 'full',
): { state: BoardState; cursor: BoardCursor; messages: string[] } {
  const messages: string[] = []
  for (const key of keys) {
    const outcome = keyStep(state, snapPoints(state), 'set-square', cursor, key, [], mode)
    if (!outcome) {
      messages.push('(ignored)')
      continue
    }
    cursor = outcome.cursor
    if (outcome.draft) {
      const change = applyDraft(state, outcome.draft)
      state = change.state
      messages.push(change.message)
    } else {
      messages.push(outcome.message)
    }
  }
  return { state, cursor, messages }
}

const times = (key: BoardKey, n: number): BoardKey[] => Array.from({ length: n }, () => key)

function measureTask(value: number, direction: number) {
  const task: ConstructionTask = buildMeasureAngleTask(value, direction)
  if (task.kind !== 'measure-angle') throw new Error('expected a measure task')
  return task
}

function drawTask(value: number, direction: number) {
  const task: ConstructionTask = buildDrawAngleTask(value, direction)
  if (task.kind !== 'draw-angle') throw new Error('expected a draw task')
  return task
}

const at = (p: Pt): BoardCursor => ({ step: 'choose', at: p })

describe('set square: lines through the centre', () => {
  it('finds the legs of an angle with their names', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const legs = legsAt(board, task.vertex)
    expect(legs.map((l) => [Math.round(l.direction), l.name, l.toward])).toEqual([
      [20, 'SP', 'P'],
      [67, 'SQ', 'Q'],
    ])
    expect(alignments(legs).map((a) => [Math.round(a.rotation), a.row])).toEqual([
      [20, 'outer'],
      [200, 'inner'],
      [67, 'outer'],
      [247, 'inner'],
    ])
    expect(firstRotation(board, task.vertex)).toBeCloseTo(20, 9)
  })

  it('finds both halves of a segment through the centre and none at a free point', () => {
    const board = createBoard({ points: { A: pt(2, 5), M: pt(6, 5), B: pt(10, 5) }, segments: [['A', 'B']], equal: [], angles: [] })
    expect(legsAt(board, pt(6, 5)).map((l) => [Math.round(l.direction), l.name])).toEqual([
      [180, 'MA'],
      [0, 'MB'],
    ])
    expect(legsAt(board, pt(6, 8))).toEqual([])
    expect(firstRotation(board, pt(6, 8))).toBe(0)
  })
})

describe('set square: measuring', () => {
  it('lays the zero edge on the first leg and reads both rows', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const run = press(board, at(task.vertex), ['enter', 'enter'])
    expect(run.messages).toEqual([
      'Geodreieck an S. Nullkante auf SP, die äußere Skala beginnt bei P mit 0°.',
      'Geodreieck liegt. Markierung auf SQ: außen 47°, innen 133°.',
    ])
    expect(run.cursor).toMatchObject({ step: 'placed' })
    if (run.cursor.step === 'placed') expect(run.cursor.mark).toBeCloseTo(47, 9)
  })

  it('turns over, turns in steps and snaps onto the next leg', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const run = press(board, at(task.vertex), ['enter', 'down', 'right', 'page-up', 'end', 'end'])
    expect(run.messages.slice(1)).toEqual([
      'Umgedreht. Geodreieck an S. Nullkante auf SP, die innere Skala beginnt bei P mit 0°.',
      'Geodreieck an S. Nullkante in Richtung 201°.',
      'Geodreieck an S. Nullkante in Richtung 211°.',
      'Geodreieck an S. Nullkante auf SP, die äußere Skala beginnt bei P mit 0°.',
      'Geodreieck an S. Nullkante auf SP, die innere Skala beginnt bei P mit 0°.',
    ])
  })

  it('says when no line crosses the scale and puts the mark on the middle line', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const run = press(board, at(task.vertex), ['enter', 'down', 'enter', 'escape', 'escape'])
    expect(run.messages.slice(2)).toEqual([
      'Geodreieck liegt. Keine Linie kreuzt die Skala. Markierung auf der Mittellinie: außen 90°, innen 90°.',
      'Wieder drehen. Geodreieck an S. Nullkante auf SP, die innere Skala beginnt bei P mit 0°.',
      'Geodreieck weggelegt.',
    ])
    expect(run.cursor).toEqual(at(task.vertex))
  })

  it('reads a reflex angle on the other side: the inner reading is 360° minus the angle', () => {
    const task = measureTask(250, 30)
    const board = createBoard(task.figure)
    // Zero edge on SQ (second leg, outer 0° on it): SP crosses the scale at 110°.
    const run = press(board, at(task.vertex), ['enter', 'end', 'end', 'enter'])
    expect(run.messages.at(-1)).toBe('Geodreieck liegt. Markierung auf SP: außen 110°, innen 70°.')
  })

  it('reads off the raster as "etwa", and moves the mark in steps up to the ends of the scale', () => {
    expect(readingText(53.13)).toBe('etwa 53°')
    expect(readingText(47)).toBe('47°')
    const board = createBoard({ points: { S: pt(6, 5) }, segments: [], equal: [], angles: [] })
    const run = press(board, at(pt(6, 5)), ['enter', 'enter', ...times('page-down', 9), 'left', 'page-up'])
    expect(run.messages.slice(2, 4)).toEqual(['Markierung: außen 80°, innen 100°.', 'Markierung: außen 70°, innen 110°.'])
    expect(run.messages.at(-2)).toBe('Ende der Skala.')
    expect(run.messages.at(-1)).toBe('Markierung: außen 10°, innen 170°.')
  })

  it('jumps the mark onto crossing lines with Pos1 and Ende', () => {
    const task = measureTask(47, 20)
    let board = createBoard(task.figure)
    board = applyDraft(board, { kind: 'ray', origin: task.vertex, direction: 120 }).state
    const run = press(board, at(task.vertex), ['enter', 'enter', 'end', 'end', 'home'])
    expect(run.messages.slice(2)).toEqual([
      'Markierung auf dem Strahl: außen 100°, innen 80°.',
      'Markierung auf SQ: außen 47°, innen 133°.',
      'Markierung auf dem Strahl: außen 100°, innen 80°.',
    ])
  })

  it('only reads in read mode', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const run = press(board, at(task.vertex), ['enter', 'enter', 'enter'], 'read')
    expect(run.messages.at(-1)).toBe('Markierung auf SQ: außen 47°, innen 133°.')
    expect(drawnObjects(run.state)).toEqual([])
  })
})

describe('set square: drawing angles', () => {
  it('draws the second leg with an angle mark; the check of the math core accepts it; one undo removes both', () => {
    const task = drawTask(40, 0)
    const board = createBoard(task.figure)
    const run = press(board, at(task.vertex), ['enter', 'enter', ...times('left', 50), 'enter'])
    expect(run.messages.at(-2)).toBe('Markierung: außen 40°, innen 140°.')
    expect(run.messages.at(-1)).toBe('Strahl von S, Richtung 40° gezeichnet. Mit Winkelbogen.')
    const drawn = drawnObjects(run.state)
    expect(drawn.map((o) => o.kind)).toEqual(['ray', 'angle'])
    expect(drawn.map((o) => objectText(run.state, o))).toEqual(['Strahl von S, Richtung 40°', 'Winkelbogen bei S'])
    const ray = drawn[0]
    if (ray?.kind !== 'ray') throw new Error('expected a ray')
    expect(checkDrawnAngle(task, polarPoint(ray.origin, 4, ray.direction))).toEqual({ kind: 'correct' })
    expect(undoChange(run.state).message).toBe('Rückgängig: Strahl von S, Richtung 40°, Winkelbogen bei S entfernt.')
    expect(drawnObjects(undoChange(run.state).state)).toEqual([])
  })

  it('draws a right angle on the middle line, with the arc between the new ray and the leg on the zero edge', () => {
    const task = drawTask(40, 0)
    const board = createBoard(task.figure)
    expect(squareDraft(board, task.vertex, 0, 90)).toEqual({ kind: 'ray', origin: task.vertex, direction: 90, arc: { from: 0, sweep: 90 } })
    // Turned over: the inner 0° lies on SP; the arc runs from the ray to SP.
    expect(squareDraft(board, task.vertex, 180, 140)).toEqual({ kind: 'ray', origin: task.vertex, direction: 320, arc: { from: 320, sweep: 40 } })
    expect(squareDraft(board, task.vertex, 0, 0)).toEqual({ kind: 'ray', origin: task.vertex, direction: 0 })
  })
})

describe('set square: pointer', () => {
  it('turns so that the middle line points to the pointer, snapping onto legs within 5°', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const S = task.vertex
    expect(rotationToward(board, S, polarPoint(S, 3, 23 + 90), 0)).toBeCloseTo(20, 9)
    expect(rotationToward(board, S, polarPoint(S, 3, 30 + 90), 0)).toBe(30)
    expect(rotationToward(board, S, polarPoint(S, 0.2, 30), 7)).toBe(7)
  })

  it('moves the mark to the pointer, snapping onto crossing lines within 2°', () => {
    const task = measureTask(47, 20)
    const board = createBoard(task.figure)
    const S = task.vertex
    expect(markToward(board, S, 20, polarPoint(S, 3, 68))).toBeCloseTo(47, 9)
    expect(markToward(board, S, 20, polarPoint(S, 3, 80))).toBe(60)
    expect(markToward(board, S, 20, polarPoint(S, 3, 10))).toBe(0)
    expect(squareZone(S, 20, polarPoint(S, 0.3, 100), 0.5)).toBe('center')
    expect(squareZone(S, 20, polarPoint(S, 3, 100), 0.5)).toBe('scale')
    expect(squareZone(S, 20, polarPoint(S, 3, 300), 0.5)).toBe('other')
  })
})

describe('set square: texts and lens', () => {
  it('has ticks every degree around the mark, numbers every 10°', () => {
    const ticks = lensTicks(47)
    expect(ticks[0]?.value).toBe(32)
    expect(ticks.at(-1)?.value).toBe(62)
    expect(ticks.filter((t) => t.size === 10).map((t) => t.value)).toEqual([40, 50, 60])
    expect(lensTicks(3).at(0)?.value).toBe(0)
  })

  it('describes a set square that does not lie on a line', () => {
    const board = createBoard({ points: { S: pt(6, 5) }, segments: [], equal: [], angles: [] })
    expect(alignText(board, pt(6, 5), 35)).toBe('Geodreieck an S. Nullkante in Richtung 35°.')
    expect(crossings(legsAt(board, pt(6, 5)), 35)).toEqual([])
    expect(markText(board, pt(6, 5), 35, 90)).toBe('Markierung auf der Mittellinie: außen 90°, innen 90°.')
  })
})

describe('marks of the figure on the board', () => {
  it('takes the angle marks and equal ticks of the figure as given objects', () => {
    const task = buildAngleBisectorTask(70, 15)
    const board = createBoard(task.figure)
    expect(board.objects.map((o) => o.kind)).toEqual(['point', 'point', 'point', 'segment', 'segment', 'angle'])
    const angle = board.objects.at(-1)
    expect(angle && objectText(board, angle)).toBe('Winkel α bei S, 70°')
    const { marks } = boardMarks(board)
    expect(marks.map((m) => (m.label ? angleLabelString(m.label) : null))).toEqual(['α = 70°'])

    const measure = createBoard(measureTask(47, 20).figure)
    const unknown = measure.objects.at(-1)
    expect(unknown && objectText(measure, unknown)).toBe('Winkel α bei S (gesucht)')

    const equal = createBoard({ points: { A: pt(2, 2), B: pt(6, 2), C: pt(4, 6) }, segments: [['A', 'B'], ['B', 'C']], equal: [['A', 'C'], ['B', 'C']], angles: [] })
    const ticks = equal.objects.at(-1)
    expect(ticks && objectText(equal, ticks)).toBe('AC und BC gleich lang markiert')
    expect(boardMarks(equal).ticks).toHaveLength(2)
  })

  it('keeps angle labels off the names of the points', () => {
    const task = buildAngleBisectorTask(70, 15)
    const board = createBoard(task.figure)
    const [mark] = boardMarks(board).marks
    const names = boardNameBoxes(board)
    expect(names).toHaveLength(3)
    for (const box of names) {
      const label = mark?.label
      if (!label) throw new Error('missing label')
      const apart =
        Math.abs(label.at.x - box.at.x) >= (label.width + box.width) / 2 || Math.abs(label.at.y - box.at.y) >= (label.height + box.height) / 2
      expect(apart).toBe(true)
    }
  })

  it('keeps the names of the points off the angle marks and off the lines', () => {
    const tasks = [
      buildAngleBisectorTask(70, 15),
      ...[47, 125, 250, 300].flatMap((value) => [0, 40, 95, 160, 220, 300].map((direction) => buildMeasureAngleTask(value, direction))),
    ]
    for (const task of tasks) {
      const board = createBoard(task.figure)
      const boxes = boardNameBoxes(board)
      const sectors = board.objects.flatMap((o) =>
        o.kind === 'angle' ? [[o.at, ...arcPolyline(o.at, angleRadius(o.sweep), o.from, o.sweep)]] : [],
      )
      const lines = board.objects.flatMap((o) => (o.kind === 'segment' ? [[o.from, o.to] as const] : []))
      for (const box of boxes) {
        for (const sector of sectors) expect(boxTouchesArea(box, sector)).toBe(false)
        const rect = {
          minX: box.at.x - box.width / 2,
          maxX: box.at.x + box.width / 2,
          minY: box.at.y - box.height / 2,
          maxY: box.at.y + box.height / 2,
        }
        for (const [p, q] of lines) expect(segmentHitsRect(p, q, rect)).toBe(false)
      }
    }
  })

  it('leaves a name at the upper right where nothing is in the way', () => {
    const board = createBoard({ points: { A: pt(2, 2), B: pt(8, 2) }, segments: [['A', 'B']], equal: [], angles: [] })
    const places = boardNamePlaces(board)
    for (const point of board.objects) {
      if (point.kind === 'point') expect(places.get(point.id)).toEqual(boardNameOffset(point.at, board.sheet))
    }
  })

  it('moves the name of S off the angle of the bisector card (70° from 15°)', () => {
    const task = buildAngleBisectorTask(70, 15)
    const board = createBoard(task.figure)
    const s = board.objects.find((o) => o.kind === 'point' && o.name === 'S')
    if (!s || s.kind !== 'point') throw new Error('missing S')
    expect(boardNamePlaces(board).get(s.id)).not.toEqual(boardNameOffset(s.at, board.sheet))
  })
})
