// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  buildAngleBisectorTask,
  buildPerpendicularBisectorTask,
  buildTriangleConstructionTask,
  checkAngleBisector,
  checkConstructedTriangle,
  checkPerpendicularBisector,
  pt,
  type ConstructionTask,
  type Pt,
} from '../math'
import {
  addToBoard,
  aimCursor,
  applyDraft,
  boardKey,
  canUndo,
  clearChange,
  clipLineToSheet,
  clipRayToSheet,
  createBoard,
  cursorDraft,
  drawnObjects,
  fitLength,
  keyStep,
  maxLengthOnSheet,
  nameDraft,
  nearestSnap,
  nextPointName,
  pointNamed,
  rasterRadius,
  rasterSegment,
  snapPoints,
  snapText,
  START_CURSOR,
  startCursor,
  undoChange,
  type BoardCursor,
  type BoardKey,
  type BoardState,
  type BoardTool,
} from '.'
import { directionText, lengthText, objectText, previewLabel } from './texts'

function expectPoint(actual: Pt | undefined | null, x: number, y: number) {
  expect(actual).toBeTruthy()
  expect(actual?.x).toBeCloseTo(x, 9)
  expect(actual?.y).toBeCloseTo(y, 9)
}

/** Runs keys like the board does: drafts are drawn, messages collected. */
function press(
  state: BoardState,
  tool: BoardTool,
  cursor: BoardCursor,
  keys: readonly BoardKey[],
  names: readonly string[] = [],
): { state: BoardState; cursor: BoardCursor; messages: string[] } {
  const messages: string[] = []
  for (const key of keys) {
    const outcome = keyStep(state, snapPoints(state), tool, cursor, key, names)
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

/** Moves the choosing cursor to the snap point at `p`. */
function chooseAt(state: BoardState, p: Pt): BoardCursor {
  const snap = snapPoints(state).find((s) => Math.hypot(s.at.x - p.x, s.at.y - p.y) < 1e-6)
  if (!snap) throw new Error(`no snap point at (${p.x}|${p.y})`)
  return { step: 'choose', at: snap.at }
}

function triangleTask(task: ConstructionTask) {
  if (task.kind !== 'construct-triangle') throw new Error('expected a triangle task')
  return task
}

describe('board', () => {
  it('starts with the figure of a task, given and not undoable', () => {
    const task = buildPerpendicularBisectorTask(6)
    const board = createBoard(task.figure)
    expect(board.objects.map((o) => o.kind)).toEqual(['point', 'point', 'segment'])
    expect(board.objects.every((o) => o.given)).toBe(true)
    expect(pointNamed(board, 'A')).toEqual(task.figure.points.A)
    expect(canUndo(board)).toBe(false)
    expect(createBoard().objects).toEqual([])
  })

  it('rejects degenerate, off-sheet and duplicate drafts and taken names', () => {
    const board = createBoard({ points: { A: pt(2, 2) }, segments: [], equal: [], angles: [] })
    expect(addToBoard(board, { kind: 'segment', from: pt(2, 2), to: pt(2, 2) })).toEqual({ kind: 'rejected', reason: 'degenerate' })
    expect(addToBoard(board, { kind: 'segment', from: pt(2, 2), to: pt(13, 2) })).toEqual({ kind: 'rejected', reason: 'off-sheet' })
    expect(addToBoard(board, { kind: 'circle', center: pt(2, 2), radius: 0 })).toEqual({ kind: 'rejected', reason: 'degenerate' })
    expect(addToBoard(board, { kind: 'point', name: 'A', at: pt(5, 5) })).toEqual({ kind: 'rejected', reason: 'name-taken' })
    expect(addToBoard(board, { kind: 'point', name: 'C', at: pt(2, 2) })).toEqual({ kind: 'rejected', reason: 'point-named' })

    const circle = applyDraft(board, { kind: 'circle', center: pt(2, 2), radius: 3 })
    expect(circle.message).toBe('Kreis um A mit r = 3 cm gezeichnet.')
    expect(applyDraft(circle.state, { kind: 'circle', center: pt(2, 2), radius: 3 }).message).toBe('Das ist schon gezeichnet.')

    const line = applyDraft(board, { kind: 'line', through: [pt(1, 1), pt(3, 3)] }).state
    expect(addToBoard(line, { kind: 'line', through: [pt(5, 5), pt(4, 4)] })).toEqual({ kind: 'rejected', reason: 'duplicate' })
    const segment = applyDraft(board, { kind: 'segment', from: pt(2, 2), to: pt(5, 2) }).state
    expect(addToBoard(segment, { kind: 'segment', from: pt(5, 2), to: pt(2, 2) })).toEqual({ kind: 'rejected', reason: 'duplicate' })
  })

  it('undoes step by step and clears only what was drawn', () => {
    let board = createBoard({ points: { A: pt(2, 2) }, segments: [], equal: [], angles: [] })
    board = applyDraft(board, { kind: 'circle', center: pt(2, 2), radius: 3 }).state
    board = applyDraft(board, { kind: 'segment', from: pt(2, 2), to: pt(8, 2) }).state
    expect(drawnObjects(board)).toHaveLength(2)

    const cleared = clearChange(board)
    expect(cleared.message).toBe('Alles gelöscht. Die gegebene Figur bleibt.')
    expect(cleared.state.objects).toHaveLength(1)
    expect(clearChange(cleared.state).message).toBe('Es ist noch nichts gezeichnet.')

    const restored = undoChange(cleared.state)
    expect(restored.message).toBe('Rückgängig: Die Zeichnung ist wieder da.')
    expect(restored.state.objects).toHaveLength(3)

    const once = undoChange(restored.state)
    expect(once.message).toBe('Rückgängig: Strecke von A, 6 cm entfernt.')
    const twice = undoChange(once.state)
    expect(twice.message).toBe('Rückgängig: Kreis um A mit r = 3 cm entfernt.')
    expect(canUndo(twice.state)).toBe(false)
    expect(undoChange(twice.state).message).toBe('Nichts rückgängig zu machen.')
  })
})

describe('snap points', () => {
  it('lists named points by name, then ends and intersections in drawing order, each once', () => {
    let board = createBoard({ points: { B: pt(8, 3), A: pt(2, 3) }, segments: [['A', 'B']], equal: [], angles: [] })
    board = applyDraft(board, { kind: 'circle', center: pt(2, 3), radius: 4 }).state
    board = applyDraft(board, { kind: 'circle', center: pt(8, 3), radius: 4 }).state
    const snaps = snapPoints(board)
    expect(snaps.map((s) => snapText(board, s))).toEqual([
      'A',
      'B',
      'Schnittpunkt von Strecke AB und Kreis um A (4 cm)',
      'Schnittpunkt von Strecke AB und Kreis um B (4 cm)',
      'Schnittpunkt von Kreis um A (4 cm) und Kreis um B (4 cm), oben',
      'Schnittpunkt von Kreis um A (4 cm) und Kreis um B (4 cm), unten',
    ])
    expectPoint(snaps[2]?.at, 6, 3)
    expectPoint(snaps[4]?.at, 5, 3 + Math.sqrt(7))
    expectPoint(snaps[5]?.at, 5, 3 - Math.sqrt(7))
  })

  it('leaves out intersections off the sheet and names ends of segments', () => {
    let board = createBoard({ points: { A: pt(1, 1) }, segments: [], equal: [], angles: [] })
    board = applyDraft(board, { kind: 'segment', from: pt(1, 1), to: pt(5, 1) }).state
    // The circle around (5|1) meets the line y = 1 at x = 0 and x = 10, the segment at neither.
    board = applyDraft(board, { kind: 'circle', center: pt(5, 1), radius: 5 }).state
    const snaps = snapPoints(board)
    expect(snaps.map((s) => snapText(board, s))).toEqual(['A', 'Ende der Strecke von A (4 cm)'])
  })

  it('finds the nearest snap point within reach, except the start', () => {
    const board = createBoard({ points: { A: pt(2, 2), B: pt(3, 2) }, segments: [], equal: [], angles: [] })
    const snaps = snapPoints(board)
    expect(nearestSnap(snaps, pt(2.2, 2.1), 0.5)?.origin).toEqual({ kind: 'named', name: 'A' })
    expect(nearestSnap(snaps, pt(2.2, 2.1), 0.5, pt(2, 2))).toBeUndefined()
    expect(nearestSnap(snaps, pt(2.6, 2), 0.5)?.origin).toEqual({ kind: 'named', name: 'B' })
    expect(nearestSnap(snaps, pt(6, 6), 0.5)).toBeUndefined()
  })

  it('meets rays and lines', () => {
    let board = createBoard({ points: { S: pt(2, 2) }, segments: [], equal: [], angles: [] })
    board = applyDraft(board, { kind: 'ray', origin: pt(2, 2), direction: 45 }).state
    board = applyDraft(board, { kind: 'line', through: [pt(0, 6), pt(12, 6)] }).state
    const snaps = snapPoints(board)
    expect(snaps.map((s) => snapText(board, s))).toEqual(['S', 'Schnittpunkt von Strahl von S und Gerade'])
    expectPoint(snaps[1]?.at, 6, 6)
  })
})

describe('raster', () => {
  it('rounds the ruler to 0,5 cm and 1° and keeps it on the sheet', () => {
    expect(rasterSegment(pt(1, 1), pt(4.2, 1.1), { width: 12, height: 10 })).toEqual({ length: 3, direction: 2 })
    expect(rasterSegment(pt(1, 1), pt(1.1, 1), { width: 12, height: 10 })).toEqual({ length: 0.5, direction: 0 })
    expect(rasterSegment(pt(10, 5), pt(20, 5), { width: 12, height: 10 })).toEqual({ length: 2, direction: 0 })
    expect(maxLengthOnSheet(pt(11, 5), 0, { width: 12, height: 10 })).toBe(1)
    expect(maxLengthOnSheet(pt(0, 0), 45, { width: 12, height: 10 })).toBe(14)
    expect(maxLengthOnSheet(pt(5, 0), 90, { width: 12, height: 10 })).toBe(10)
    expect(maxLengthOnSheet(pt(12, 5), 0, { width: 12, height: 10 })).toBe(0)
    expect(fitLength(pt(11.8, 5), 0, 3, { width: 12, height: 10 })).toBe(0)
    expect(rasterRadius(4.26)).toBe(4.5)
    expect(rasterRadius(0.1)).toBe(0.5)
    expect(rasterRadius(40)).toBe(15)
  })

  it('clips lines and rays to the sheet', () => {
    const sheet = { width: 12, height: 10 }
    const line = clipLineToSheet(pt(1, 1), pt(2, 2), sheet)
    expectPoint(line?.[0], 0, 0)
    expectPoint(line?.[1], 10, 10)
    const ray = clipRayToSheet(pt(6, 5), 0, sheet)
    expectPoint(ray?.[0], 6, 5)
    expectPoint(ray?.[1], 12, 5)
    expect(clipLineToSheet(pt(0, 11), pt(1, 11), sheet)).toBeNull()
    expect(clipLineToSheet(pt(1, 1), pt(1, 1), sheet)).toBeNull()
  })

  it('formats lengths and directions', () => {
    expect(lengthText(6.5)).toBe('6,5 cm')
    expect(lengthText(4.2895)).toBe('4,3 cm')
    expect(directionText(30)).toBe('30°')
    expect(directionText(36.8699)).toBe('36,9°')
  })
})

describe('keyboard', () => {
  it('maps keys', () => {
    expect(boardKey('ArrowLeft')).toBe('left')
    expect(boardKey('PageUp')).toBe('page-up')
    expect(boardKey(' ')).toBe('enter')
    expect(boardKey('Escape')).toBe('escape')
    expect(boardKey('a')).toBeUndefined()
  })

  it('chooses snap points in order, wrapping around', () => {
    const board = createBoard({ points: { A: pt(2, 2), B: pt(8, 2) }, segments: [], equal: [], angles: [] })
    const { cursor, messages } = press(board, 'ruler', START_CURSOR, ['right', 'right', 'right', 'left', 'end', 'home'])
    expect(messages).toEqual(['A (1 von 2)', 'B (2 von 2)', 'A (1 von 2)', 'B (2 von 2)', 'B (2 von 2)', 'A (1 von 2)'])
    expect(cursor).toEqual({ step: 'choose', at: pt(2, 2) })
    expect(press(board, 'ruler', START_CURSOR, ['enter']).messages).toEqual(['Wähle zuerst mit den Pfeiltasten einen Punkt.'])
    expect(press(board, 'ruler', START_CURSOR, ['escape', 'page-up']).messages).toEqual(['(ignored)', '(ignored)'])
    expect(press(createBoard(), 'ruler', START_CURSOR, ['right']).messages).toEqual(['Auf dem Blatt gibt es noch keinen Punkt.'])
  })

  it('draws a segment with length and direction', () => {
    const board = createBoard({ points: { A: pt(2, 2) }, segments: [], equal: [], angles: [] })
    const run = press(board, 'ruler', chooseAt(board, pt(2, 2)), ['enter', 'up', 'right', 'page-up', 'left', 'down'])
    expect(run.messages).toEqual([
      'Strecke von A: 1 cm, Richtung 0°',
      'Strecke von A: 1,5 cm, Richtung 0°',
      'Strecke von A: 1,5 cm, Richtung 1°',
      'Strecke von A: 1,5 cm, Richtung 11°',
      'Strecke von A: 1,5 cm, Richtung 10°',
      'Strecke von A: 1 cm, Richtung 10°',
    ])
    expect(previewLabel(run.cursor)).toBe('1 cm · 10°')
    const drawn = press(run.state, 'ruler', run.cursor, ['down', 'down', 'enter'])
    expect(drawn.messages).toEqual([
      'Strecke von A: 0,5 cm, Richtung 10°',
      'Kürzer als 0,5 cm geht nicht.',
      'Strecke von A, 0,5 cm gezeichnet.',
    ])
    expect(drawn.cursor.step).toBe('choose')
    // Below 0° the direction wraps to 359°.
    const turned = press(board, 'ruler', chooseAt(board, pt(2, 2)), ['enter', 'left'])
    expect(turned.messages.at(-1)).toBe('Strecke von A: 1 cm, Richtung 359°')
  })

  it('stops at the edge and shortens a turned segment', () => {
    // A lies on the lower edge, 1 cm from the right edge.
    const board = createBoard({ points: { A: pt(11, 0) }, segments: [], equal: [], angles: [] })
    const run = press(board, 'ruler', chooseAt(board, pt(11, 0)), ['enter', 'up', 'page-down'])
    expect(run.messages).toEqual([
      'Strecke von A: 1 cm, Richtung 0°',
      'Rand erreicht.',
      'Richtung 350°: In diese Richtung ist kein Platz.',
    ])
    const back = press(run.state, 'ruler', run.cursor, ['enter', 'page-up', 'page-up', 'escape'])
    expect(back.messages).toEqual([
      'Die Strecke passt in diese Richtung nicht aufs Blatt.',
      'Strecke von A: 0,5 cm, Richtung 0°',
      'Strecke von A: 0,5 cm, Richtung 10°',
      'Abgebrochen. Zurück bei A.',
    ])
    expect(back.cursor).toEqual({ step: 'choose', at: pt(11, 0) })
    // At the right edge the ruler starts upwards.
    const edge = createBoard({ points: { E: pt(12, 5) }, segments: [], equal: [], angles: [] })
    expect(startCursor('ruler', pt(12, 5), edge, snapPoints(edge))).toEqual({
      step: 'ruler',
      start: pt(12, 5),
      length: 1,
      direction: 90,
      target: null,
    })
  })

  it('ends a segment on a snap point with Pos1 and Ende and goes back to the raster with the arrows', () => {
    const board = createBoard({ points: { A: pt(2, 2), B: pt(5, 6), C: pt(8, 2) }, segments: [], equal: [], angles: [] })
    const run = press(board, 'ruler', chooseAt(board, pt(2, 2)), ['enter', 'end', 'end', 'home', 'up'])
    expect(run.messages).toEqual([
      'Strecke von A: 1 cm, Richtung 0°',
      'Strecke von A bis B: 5 cm, Richtung 53,1°',
      'Strecke von A bis C: 6 cm, Richtung 0°',
      'Strecke von A bis B: 5 cm, Richtung 53,1°',
      'Strecke von A: 5,5 cm, Richtung 53°',
    ])
    const toB = press(board, 'ruler', chooseAt(board, pt(2, 2)), ['enter', 'end', 'enter'])
    expect(toB.messages.at(-1)).toBe('Strecke AB, 5 cm gezeichnet.')
    expect(toB.cursor).toEqual({ step: 'choose', at: pt(5, 6) })
  })

  it('draws a line through two snap points and a circle with the compass', () => {
    const board = createBoard({ points: { P: pt(2, 2), Q: pt(6, 5) }, segments: [], equal: [], angles: [] })
    const line = press(board, 'line', chooseAt(board, pt(2, 2)), ['enter', 'right', 'enter'])
    expect(line.messages).toEqual(['Gerade durch P und Q', 'Gerade durch P und Q', 'Gerade durch P und Q gezeichnet.'])

    const circle = press(board, 'compass', chooseAt(board, pt(2, 2)), ['enter', 'up', 'page-up', 'left', 'enter'])
    expect(circle.messages).toEqual([
      'Kreis um P: r = 1 cm',
      'Kreis um P: r = 1,5 cm',
      'Kreis um P: r = 2,5 cm',
      'Kreis um P: r = 2 cm',
      'Kreis um P mit r = 2 cm gezeichnet.',
    ])
    const small = press(board, 'compass', chooseAt(board, pt(2, 2)), ['enter', 'down', 'down'])
    expect(small.messages.slice(1)).toEqual(['Kreis um P: r = 0,5 cm', 'Kleiner als 0,5 cm geht nicht.'])
  })

  it('names snap points with the next free name', () => {
    let board = createBoard({ points: { A: pt(2, 4), B: pt(8, 4) }, segments: [], equal: [], angles: [] })
    board = applyDraft(board, { kind: 'circle', center: pt(2, 4), radius: 5 }).state
    board = applyDraft(board, { kind: 'circle', center: pt(8, 4), radius: 5 }).state
    expect(nextPointName(board, ['C', 'D'])).toBe('C')
    const top = snapPoints(board).find((s) => s.origin.kind === 'intersection' && s.origin.side === 'oben')
    if (!top) throw new Error('missing intersection')
    const run = press(board, 'name', { step: 'choose', at: top.at }, ['enter', 'enter'], ['C'])
    expect(run.messages).toEqual(['Punkt C benannt.', 'Der Punkt heißt schon C.'])
    expectPoint(pointNamed(run.state, 'C'), 5, 8)
    expect(nameDraft(run.state, pt(2, 4), ['D'])).toBe('Der Punkt heißt schon A.')
    expect(nameDraft(run.state, pt(5, 0), ['C'])).toBe('Alle Namen sind vergeben.')
  })
})

describe('pointer', () => {
  it('aims the ruler at a snap point within reach, otherwise at the raster', () => {
    const board = createBoard({ points: { A: pt(2, 2), B: pt(5, 6) }, segments: [], equal: [], angles: [] })
    const snaps = snapPoints(board)
    const start = startCursor('ruler', pt(2, 2), board, snaps)
    if (!start) throw new Error('missing cursor')
    expect(aimCursor(start, pt(5.2, 5.9), board, snaps, 0.5)).toMatchObject({ target: pt(5, 6) })
    expect(aimCursor(start, pt(6.1, 2.2), board, snaps, 0.5)).toMatchObject({ target: null, length: 4, direction: 3 })
    // The start itself is no end.
    expect(aimCursor(start, pt(2.1, 2), board, snaps, 0.5)).toMatchObject({ target: null, length: 0.5 })

    const compass = startCursor('compass', pt(2, 2), board, snaps)
    if (!compass) throw new Error('missing cursor')
    expect(aimCursor(compass, pt(2, 5.3), board, snaps, 0.5)).toMatchObject({ radius: 3.5 })
    const line = startCursor('line', pt(2, 2), board, snaps)
    if (!line) throw new Error('missing cursor')
    expect(aimCursor(line, pt(9, 9), board, snaps, 0.5)).toMatchObject({ target: null })
    expect(cursorDraft(aimCursor(line, pt(5, 6.2), board, snaps, 0.5))).toEqual({ kind: 'line', through: [pt(2, 2), pt(5, 6)] })
    expect(startCursor('name', pt(2, 2), board, snaps)).toBeNull()
  })
})

describe('constructions on the board', () => {
  it('constructs a triangle from SSS with the keyboard, both intersections count', () => {
    const task = triangleTask(buildTriangleConstructionTask({ a: 4, b: 5, c: 6 }))
    const A = task.start.at
    let board = createBoard(task.figure)
    // c = 6 cm from A to the right.
    let run = press(board, 'ruler', chooseAt(board, A), ['enter', ...times('up', 10), 'enter'])
    expect(run.messages.at(-1)).toBe('Strecke von A, 6 cm gezeichnet.')
    board = run.state
    const B = pt(A.x + 6, A.y)
    // Name B, then circles around A (b = 5 cm) and B (a = 4 cm).
    board = press(board, 'name', chooseAt(board, B), ['enter'], ['B', 'C']).state
    run = press(board, 'compass', chooseAt(board, A), ['enter', ...times('up', 8), 'enter'])
    expect(run.messages.at(-1)).toBe('Kreis um A mit r = 5 cm gezeichnet. 1 neuer Schnittpunkt.')
    run = press(run.state, 'compass', chooseAt(run.state, B), ['enter', ...times('up', 6), 'enter'])
    expect(run.messages.at(-1)).toBe('Kreis um B mit r = 4 cm gezeichnet. 3 neue Schnittpunkte.')
    board = run.state

    const meets = snapPoints(board).filter(
      (s) => s.origin.kind === 'intersection' && s.origin.side !== null,
    )
    expect(meets.map((s) => snapText(board, s))).toEqual([
      'Schnittpunkt von Kreis um A (5 cm) und Kreis um B (4 cm), oben',
      'Schnittpunkt von Kreis um A (5 cm) und Kreis um B (4 cm), unten',
    ])
    for (const meet of meets) {
      let done = press(board, 'name', { step: 'choose', at: meet.at }, ['enter'], ['B', 'C']).state
      const C = pointNamed(done, 'C')
      if (!C) throw new Error('missing C')
      // Ende goes to the first other snap point (A), twice to the second (B).
      done = press(done, 'ruler', chooseAt(done, C), ['enter', 'end', 'enter']).state
      done = press(done, 'ruler', chooseAt(done, C), ['enter', 'end', 'end', 'enter']).state
      expect(drawnObjects(done).filter((o) => o.kind === 'segment')).toHaveLength(3)
      const vertices = { A: pointNamed(done, 'A'), B: pointNamed(done, 'B'), C }
      expect(checkConstructedTriangle(task.given, vertices)).toEqual({ kind: 'correct' })
    }
    expectPoint(meets[0]?.at, task.solution.C.x, task.solution.C.y)
  })

  it('constructs a perpendicular bisector with the pointer steps', () => {
    const task = buildPerpendicularBisectorTask(6, 30)
    if (task.kind !== 'perpendicular-bisector') throw new Error('expected a bisector task')
    const [A, B] = task.ends
    let board = createBoard(task.figure)
    for (const center of [A, B]) {
      const cursor = startCursor('compass', center, board, snapPoints(board))
      if (!cursor) throw new Error('missing cursor')
      const aimed = aimCursor(cursor, pt(center.x, center.y + 4.1), board, snapPoints(board), 0.5)
      const draft = cursorDraft(aimed)
      if (!draft) throw new Error('missing draft')
      board = applyDraft(board, draft).state
    }
    const [P, Q] = snapPoints(board)
      .filter((s) => s.origin.kind === 'intersection' && s.origin.side !== null)
      .map((s) => s.at)
    if (!P || !Q) throw new Error('missing intersections')
    const line = startCursor('line', P, board, snapPoints(board))
    if (!line) throw new Error('missing cursor')
    const draft = cursorDraft(aimCursor(line, Q, board, snapPoints(board), 0.5))
    expect(draft).toEqual({ kind: 'line', through: [P, Q] })
    if (draft?.kind !== 'line') throw new Error('expected a line')
    board = applyDraft(board, draft).state
    expect(checkPerpendicularBisector(task.ends, draft.through)).toEqual({ kind: 'correct' })
    const drawn = board.objects.at(-1)
    expect(drawn && objectText(board, drawn)).toBe('Gerade')
  })

  it('constructs an angle bisector: arcs meet the given legs', () => {
    const task = buildAngleBisectorTask(70, 20)
    if (task.kind !== 'angle-bisector') throw new Error('expected a bisector task')
    let board = createBoard(task.figure)
    board = applyDraft(board, { kind: 'circle', center: task.vertex, radius: 3 }).state
    const onLegs = snapPoints(board).filter((s) => s.origin.kind === 'intersection')
    expect(onLegs.map((s) => snapText(board, s))).toEqual([
      'Schnittpunkt von Strecke SU und Kreis um S (3 cm)',
      'Schnittpunkt von Strecke SV und Kreis um S (3 cm)',
    ])
    const [P, Q] = onLegs.map((s) => s.at)
    if (!P || !Q) throw new Error('missing points')
    board = applyDraft(board, { kind: 'circle', center: P, radius: 3 }).state
    board = applyDraft(board, { kind: 'circle', center: Q, radius: 3 }).state
    const R = snapPoints(board).find(
      (s) => Math.hypot(s.at.x - task.solution.x, s.at.y - task.solution.y) < 1e-6,
    )
    expect(R).toBeDefined()
    if (!R) return
    const draft = { kind: 'segment', from: task.vertex, to: R.at } as const
    expect(applyDraft(board, draft).added).toBeDefined()
    expect(checkAngleBisector(task.vertex, task.legs, [draft.from, draft.to])).toEqual({ kind: 'correct' })
  })
})
