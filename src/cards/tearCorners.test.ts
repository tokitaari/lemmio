// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { polarPoint, type Vec } from '../math'
import { boxTouchesArea, segmentHitsRect } from '../shapes'
import {
  buildTearCorners,
  describeTearCorners,
  describeTearFrame,
  pieceLabel,
  straightRadius,
  TEAR_RADIUS,
  TEAR_STEPS,
  tearCornersProblems,
  tearFrame,
  tearSumLine,
  tornPiece,
  type TearCornersModel,
} from './tearCorners'
import type { TearCornersWidget } from './types'

const ACUTE: TearCornersWidget = { kind: 'tear-corners', angles: { α: 50, β: 60 } }
const OBTUSE: TearCornersWidget = { kind: 'tear-corners', angles: { α: 110, β: 30 }, c: 5 }
const ALL = [ACUTE, OBTUSE]
const EPS = 1e-6

const close = (p: Vec, q: Vec) => Math.abs(p[0] - q[0]) < EPS && Math.abs(p[1] - q[1]) < EPS
const vecOf = (p: { x: number; y: number }): Vec => [p.x, p.y]

function piece(model: TearCornersModel, frame: number, id: 'α' | 'β' | 'γ') {
  const found = tearFrame(model, frame).pieces.find((p) => p.id === id)
  if (!found) throw new Error(`no piece ${id} in frame ${frame}`)
  return found
}

describe('tearCornersProblems', () => {
  it('accepts triangles like angle-sum with every angle at least 20°', () => {
    expect(tearCornersProblems(ACUTE)).toEqual([])
    expect(tearCornersProblems(OBTUSE)).toEqual([])
  })

  it('reports bad data', () => {
    expect(tearCornersProblems({ ...ACUTE, c: 4.2 })).toEqual(['tear-corners: c must be a length in cm, whole or ,5, within 4…7'])
    expect(tearCornersProblems({ ...ACUTE, c: 8 })).toEqual(['tear-corners: c must be a length in cm, whole or ,5, within 4…7'])
    expect(tearCornersProblems({ kind: 'tear-corners', angles: { α: 50.5, β: 60 } })).toEqual([
      'tear-corners: angles must be whole degrees',
    ])
    expect(tearCornersProblems({ kind: 'tear-corners', angles: { α: 100, β: 65 } })).toEqual([
      'tear-corners: every angle (also γ = 15°) must be at least 20°',
    ])
    expect(tearCornersProblems({ kind: 'tear-corners', angles: { α: 15, β: 60 } })).toEqual([
      'tear-corners: every angle (also γ = 105°) must be at least 20°',
    ])
    expect(tearCornersProblems({ kind: 'tear-corners', angles: { α: 25, β: 135 } })).toEqual([
      'tear-corners: C lies outside its area (at most 2.5 cm beside AB, 1…6 cm above it)',
    ])
  })
})

describe('tornPiece and pieceLabel', () => {
  it('starts at the vertex and ends both straight edges on the full radius', () => {
    const at = { x: 1, y: 2 }
    const points = tornPiece(at, 30, 50, 1.4)
    expect(points[0]).toEqual([1, 2])
    const arc = points.slice(1)
    expect((arc.length - 1) % 2).toBe(0)
    expect(close(arc[0] ?? [0, 0], vecOf(polarPoint(at, 1.4, 30)))).toBe(true)
    expect(close(arc[arc.length - 1] ?? [0, 0], vecOf(polarPoint(at, 1.4, 80)))).toBe(true)
    for (const [x, y] of arc) expect(Math.hypot(x - at.x, y - at.y)).toBeLessThanOrEqual(1.4 + EPS)
  })

  it('puts the name inside a wide piece and beyond the arc of a narrow one', () => {
    const at = { x: 0, y: 0 }
    const [wx, wy] = pieceLabel(at, 0, 90, 1.4)
    expect(Math.hypot(wx, wy)).toBeLessThan(1.4)
    const [nx, ny] = pieceLabel(at, 0, 20, 1.4)
    expect(Math.hypot(nx, ny)).toBeGreaterThan(1.4)
    expect(Math.atan2(ny, nx) * (180 / Math.PI)).toBeCloseTo(10, 6)
  })
})

describe('buildTearCorners', () => {
  it.each(ALL)('has the triangle and three steps (%o)', (widget) => {
    const model = buildTearCorners(widget)
    expect(model.frames).toHaveLength(TEAR_STEPS + 1)
    expect(model.angles.α + model.angles.β + model.angles.γ).toBe(180)
    expect(model.radius).toBeGreaterThan(0)
    expect(model.radius).toBeLessThanOrEqual(TEAR_RADIUS)
    // Frame 0: the corners in place.
    expect(piece(model, 0, 'α').points[0]).toEqual(vecOf(model.A))
    expect(piece(model, 0, 'β').points[0]).toEqual(vecOf(model.B))
    expect(piece(model, 0, 'γ').points[0]).toEqual(vecOf(model.C))
    expect(tearFrame(model, 0)).toEqual(expect.objectContaining({ torn: false, line: false, straight: false }))
  })

  it.each(ALL)('moves each piece exactly from its place in the frame before (%o)', (widget) => {
    const model = buildTearCorners(widget)
    for (let i = 1; i <= TEAR_STEPS; i++) {
      for (const now of tearFrame(model, i).pieces) {
        const before = piece(model, i - 1, now.id)
        const motion = now.enter
        if (!motion) {
          now.points.forEach((p, k) => expect(close(p, before.points[k] ?? [NaN, NaN])).toBe(true))
          continue
        }
        if (motion.kind === 'translate') {
          now.points.forEach((p, k) => {
            const q = before.points[k] ?? [NaN, NaN]
            expect(close(p, [q[0] + motion.by[0], q[1] + motion.by[1]])).toBe(true)
          })
        } else if (motion.kind === 'rotate') {
          // A turn by 180° about M is the point reflection p ↦ 2M − p.
          const [mx, my] = motion.about
          now.points.forEach((p, k) => {
            const q = before.points[k] ?? [NaN, NaN]
            expect(close(p, [2 * mx - q[0], 2 * my - q[1]])).toBe(true)
          })
        }
      }
    }
  })

  it.each(ALL)('tears the corners off, then moves α and β and turns γ (%o)', (widget) => {
    const model = buildTearCorners(widget)
    expect(tearFrame(model, 1).pieces.map((p) => p.enter?.kind)).toEqual(['translate', 'translate', 'translate'])
    expect(tearFrame(model, 2).pieces.map((p) => p.enter?.kind)).toEqual(['translate', 'translate', undefined])
    expect(tearFrame(model, 3).pieces.map((p) => p.enter?.kind)).toEqual([undefined, undefined, 'rotate'])
    expect(tearFrame(model, 2)).toEqual(expect.objectContaining({ torn: true, line: true, lineAppears: true, straight: false }))
    expect(tearFrame(model, 3)).toEqual(expect.objectContaining({ torn: true, line: true, lineAppears: false, straight: true }))
  })

  it.each(ALL)('ends with the three pieces side by side at D, filling the straight angle (%o)', (widget) => {
    const model = buildTearCorners(widget)
    const { α, β } = model.angles
    const D = vecOf(model.D)
    const r = model.radius
    const α3 = piece(model, 3, 'α').points
    const β3 = piece(model, 3, 'β').points
    const γ3 = piece(model, 3, 'γ').points
    for (const points of [α3, β3, γ3]) expect(points[0]).toEqual(D)
    // α from 0° to α, γ from α to 180° − β, β from 180° − β to 180°.
    const at = (direction: number) => vecOf(polarPoint(model.D, r, direction))
    expect(close(α3[1] ?? D, at(0))).toBe(true)
    expect(close(α3[α3.length - 1] ?? D, at(α))).toBe(true)
    expect(close(γ3[1] ?? D, at(α))).toBe(true)
    expect(close(γ3[γ3.length - 1] ?? D, at(180 - β))).toBe(true)
    expect(close(β3[1] ?? D, at(180 - β))).toBe(true)
    expect(close(β3[β3.length - 1] ?? D, at(180))).toBe(true)
    // The half disc lies on g and below AB.
    for (const [, y] of [...α3, ...β3, ...γ3]) {
      expect(y).toBeGreaterThanOrEqual(model.D.y - EPS)
      expect(y).toBeLessThan(0)
    }
    expect(model.line[0][1]).toBe(model.D.y)
    expect(model.line[0][0]).toBeLessThan(model.D.x - straightRadius(model))
    expect(model.line[1][0]).toBeGreaterThan(model.D.x + straightRadius(model))
  })

  it.each(ALL)('keeps everything inside its frame (%o)', (widget) => {
    const model = buildTearCorners(widget)
    const inside = ([x, y]: Vec) =>
      x > model.bounds.minX && x < model.bounds.maxX && y > model.bounds.minY && y < model.bounds.maxY
    for (const frame of model.frames) {
      for (const p of frame.pieces) {
        for (const point of [...p.points, p.label]) expect(inside(point)).toBe(true)
      }
    }
    for (const box of model.names) expect(inside(vecOf(box.at))).toBe(true)
    expect(inside(model.line[0]) && inside(model.line[1])).toBe(true)
  })

  it.each([...ALL, { kind: 'tear-corners', angles: { α: 20, β: 20 }, c: 7 } as TearCornersWidget])(
    'keeps the names off every piece in every frame and off the sides (%o)',
    (widget) => {
      const model = buildTearCorners(widget)
      const areas = model.frames.flatMap((frame) => frame.pieces.map((p) => p.points.map(([x, y]) => ({ x, y }))))
      const sides = [
        [model.A, model.B],
        [model.B, model.C],
        [model.C, model.A],
      ] as const
      model.names.forEach((box, i) => {
        for (const area of areas) expect(boxTouchesArea(box, area)).toBe(false)
        const rect = {
          minX: box.at.x - box.width / 2,
          maxX: box.at.x + box.width / 2,
          minY: box.at.y - box.height / 2,
          maxY: box.at.y + box.height / 2,
        }
        for (const [p, q] of sides) expect(segmentHitsRect(p, q, rect)).toBe(false)
        const corner = [model.A, model.B, model.C][i]
        if (!corner) throw new Error('missing corner')
        expect(Math.hypot(box.at.x - corner.x, box.at.y - corner.y)).toBeLessThan(1.2)
      })
    },
  )

  it('moves the torn corners outwards, away from the triangle', () => {
    const model = buildTearCorners(ACUTE)
    const centre = { x: (model.A.x + model.B.x + model.C.x) / 3, y: (model.A.y + model.B.y + model.C.y) / 3 }
    for (const id of ['α', 'β', 'γ'] as const) {
      const [x0, y0] = piece(model, 0, id).points[0] ?? [0, 0]
      const [x1, y1] = piece(model, 1, id).points[0] ?? [0, 0]
      expect(Math.hypot(x1 - centre.x, y1 - centre.y)).toBeGreaterThan(Math.hypot(x0 - centre.x, y0 - centre.y))
      expect(Math.hypot(x1 - x0, y1 - y0)).toBeCloseTo(0.4, 6)
    }
  })
})

describe('texts', () => {
  it('describes the triangle and each frame, at the end with the sum line', () => {
    const model = buildTearCorners(ACUTE)
    expect(describeTearCorners(model)).toBe('Dreieck ABC mit α = 50°, β = 60° und γ = 70°')
    expect(tearSumLine(model)).toBe('α + β + γ = 50° + 60° + 70° = 180°')
    expect(describeTearFrame(model, 1)).toBe('Reiße die drei Ecken ab.')
    expect(describeTearFrame(model, 2)).toMatch(/^Lege α und β an der Geraden g im Punkt D an\./)
    expect(describeTearFrame(model, 3)).toMatch(/gestreckten Winkel\. α \+ β \+ γ = 50° \+ 60° \+ 70° = 180°\.$/)
  })
})
