// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { TermError } from '../errors'
import { angleMistake, checkAngleCalculation, checkAngleValue } from './angleCalculation'
import { normalizeAngleInput, parseAngleChain } from './angleInput'
import {
  bisectorDirection,
  checkAngleBisector,
  checkConstructedTriangle,
  checkDrawnAngle,
  checkPerpendicularBisector,
} from './checks'
import {
  ccwAngle,
  curveContains,
  directionOf,
  distanceBetween,
  innerAngle,
  intersectCurves,
  legAngle,
  normalizeDegrees,
  polarPoint,
  pt,
  sameDirection,
  sameLineDirection,
} from './geometry'
import { angleType, placeTriangle, sideType, solveTriangle, triangleCase, triangleFromPoints } from './triangle'
import type { AngleCalculationKey, Pt, TriangleData, TriangleGiven } from './types'

function expectPoint(actual: Pt | undefined, x: number, y: number) {
  expect(actual).toBeDefined()
  expect(actual?.x).toBeCloseTo(x, 9)
  expect(actual?.y).toBeCloseTo(y, 9)
}

function sortedPoints(points: Pt[]): Pt[] {
  return [...points].sort((p, q) => p.x - q.x || p.y - q.y)
}

function unique(solution: ReturnType<typeof solveTriangle>): TriangleData {
  if (solution.kind !== 'unique') throw new Error(`Expected one triangle, got ${solution.kind}`)
  return solution.triangle
}

describe('degrees and directions', () => {
  it('normalizes degrees to [0, 360)', () => {
    expect(normalizeDegrees(-30)).toBe(330)
    expect(normalizeDegrees(370)).toBe(10)
    expect(normalizeDegrees(360)).toBe(0)
    expect(normalizeDegrees(360 - 1e-10)).toBe(0)
  })

  it('measures directions counterclockwise from the positive x-axis', () => {
    expect(directionOf(pt(0, 0), pt(0, 2))).toBeCloseTo(90, 9)
    expect(directionOf(pt(0, 0), pt(-1, 0))).toBeCloseTo(180, 9)
    expect(directionOf(pt(0, 0), pt(1, -1))).toBeCloseTo(315, 9)
    expectPoint(polarPoint(pt(1, 1), 2, 90), 1, 3)
  })

  it('turns counterclockwise and measures the angle between legs', () => {
    expect(ccwAngle(350, 10)).toBeCloseTo(20, 9)
    expect(ccwAngle(10, 350)).toBeCloseTo(340, 9)
    expect(innerAngle(pt(0, 0), pt(1, 0), pt(0, 1))).toBeCloseTo(90, 9)
    expect(innerAngle(pt(0, 0), pt(1, 0), pt(-1, -1))).toBeCloseTo(135, 9)
    expect(legAngle(250)).toBe(110)
    expect(legAngle(70)).toBe(70)
  })

  it('compares directions up to ε', () => {
    expect(sameDirection(359.995, 0)).toBe(true)
    expect(sameDirection(359.9, 0)).toBe(false)
    expect(sameLineDirection(10, 190)).toBe(true)
    expect(sameLineDirection(10, 100)).toBe(false)
  })
})

describe('intersectCurves', () => {
  it('intersects lines', () => {
    const points = intersectCurves(
      { kind: 'line', point: pt(0, 0), direction: 0 },
      { kind: 'line', point: pt(2, -1), direction: 90 },
    )
    expect(points).toHaveLength(1)
    expectPoint(points[0], 2, 0)
    expect(
      intersectCurves({ kind: 'line', point: pt(0, 0), direction: 30 }, { kind: 'line', point: pt(0, 1), direction: 210 }),
    ).toEqual([])
  })

  it('intersects circles in two, one or no points', () => {
    const two = sortedPoints(
      intersectCurves({ kind: 'circle', center: pt(0, 0), radius: 5 }, { kind: 'circle', center: pt(6, 0), radius: 5 }),
    )
    expect(two).toHaveLength(2)
    expectPoint(two[0], 3, -4)
    expectPoint(two[1], 3, 4)
    const touching = intersectCurves(
      { kind: 'circle', center: pt(0, 0), radius: 2 },
      { kind: 'circle', center: pt(4, 0), radius: 2 },
    )
    expect(touching).toHaveLength(1)
    expectPoint(touching[0], 2, 0)
    expect(
      intersectCurves({ kind: 'circle', center: pt(0, 0), radius: 2 }, { kind: 'circle', center: pt(5, 0), radius: 2 }),
    ).toEqual([])
    expect(
      intersectCurves({ kind: 'circle', center: pt(0, 0), radius: 2 }, { kind: 'circle', center: pt(0, 0), radius: 3 }),
    ).toEqual([])
  })

  it('intersects a circle with a line', () => {
    const points = sortedPoints(
      intersectCurves({ kind: 'circle', center: pt(0, 0), radius: 5 }, { kind: 'line', point: pt(0, 3), direction: 0 }),
    )
    expect(points).toHaveLength(2)
    expectPoint(points[0], -4, 3)
    expectPoint(points[1], 4, 3)
  })

  it('keeps only points on segments, rays and arcs', () => {
    const circle = { kind: 'circle', center: pt(0, 0), radius: 5 } as const
    expect(intersectCurves(circle, { kind: 'segment', from: pt(0, 0), to: pt(3, 0) })).toEqual([])
    expect(intersectCurves(circle, { kind: 'segment', from: pt(-6, 0), to: pt(6, 0) })).toHaveLength(2)
    const ray = intersectCurves(circle, { kind: 'ray', origin: pt(0, 0), direction: 0 })
    expect(ray).toHaveLength(1)
    expectPoint(ray[0], 5, 0)
    const arc = intersectCurves(
      { kind: 'arc', center: pt(0, 0), radius: 5, start: 0, sweep: 90 },
      { kind: 'line', point: pt(0, 3), direction: 0 },
    )
    expect(arc).toHaveLength(1)
    expectPoint(arc[0], 4, 3)
  })

  it('counts the ends of segments and arcs as part of them', () => {
    expect(curveContains({ kind: 'segment', from: pt(0, 0), to: pt(3, 0) }, pt(3, 0))).toBe(true)
    expect(curveContains({ kind: 'segment', from: pt(0, 0), to: pt(3, 0) }, pt(3.1, 0))).toBe(false)
    expect(curveContains({ kind: 'arc', center: pt(0, 0), radius: 2, start: 90, sweep: 45 }, pt(0, 2))).toBe(true)
    expect(curveContains({ kind: 'arc', center: pt(0, 0), radius: 2, start: 90, sweep: 45 }, pt(2, 0))).toBe(false)
    expect(curveContains({ kind: 'ray', origin: pt(1, 1), direction: 45 }, pt(0, 0))).toBe(false)
  })
})

describe('triangles', () => {
  it('names the case of three given elements', () => {
    expect(triangleCase({ a: 3, b: 4, c: 5 })).toBe('sss')
    expect(triangleCase({ b: 5, c: 6, α: 50 })).toBe('sws')
    expect(triangleCase({ a: 4, b: 5, α: 30 })).toBe('ssw')
    expect(triangleCase({ c: 6, α: 50, β: 60 })).toBe('wsw')
    expect(triangleCase({ a: 6, α: 50, β: 60 })).toBe('sww')
    expect(triangleCase({ α: 50, β: 60, γ: 70 })).toBe('www')
    expect(() => triangleCase({ a: 3, b: 4 })).toThrow(RangeError)
    expect(() => triangleCase({ a: 3, b: 4, α: 180 })).toThrow(RangeError)
    expect(() => triangleCase({ a: 0, b: 4, c: 5 })).toThrow(RangeError)
  })

  it('solves SSS and checks the triangle inequality', () => {
    const t = unique(solveTriangle({ a: 3, b: 4, c: 5 }))
    expect(t.γ).toBeCloseTo(90, 9)
    expect(t.α).toBeCloseTo((Math.asin(0.6) * 180) / Math.PI, 9)
    expect(solveTriangle({ a: 2, b: 3, c: 6 })).toEqual({ kind: 'impossible', case: 'sss', reason: 'triangle-inequality' })
    expect(solveTriangle({ a: 2, b: 3, c: 5 })).toMatchObject({ kind: 'impossible' })
  })

  it('solves SWS, WSW and SWW', () => {
    const sws = unique(solveTriangle({ b: 4, c: 3, α: 90 }))
    expect(sws.a).toBeCloseTo(5, 9)
    const wsw = unique(solveTriangle({ c: 6, α: 50, β: 60 }))
    expect(wsw.γ).toBeCloseTo(70, 9)
    expect(wsw.a).toBeCloseTo((6 * Math.sin((50 * Math.PI) / 180)) / Math.sin((70 * Math.PI) / 180), 9)
    const sww = unique(solveTriangle({ a: 6, α: 50, β: 60 }))
    expect(sww.c).toBeCloseTo((6 * Math.sin((70 * Math.PI) / 180)) / Math.sin((50 * Math.PI) / 180), 9)
    expect(solveTriangle({ c: 6, α: 100, β: 80 })).toEqual({ kind: 'impossible', case: 'wsw', reason: 'angle-sum' })
  })

  it('finds two, one or no triangles for SsW', () => {
    const two = solveTriangle({ a: 4, c: 6, α: 30 })
    expect(two.kind).toBe('ambiguous')
    if (two.kind === 'ambiguous') {
      const angles = two.triangles.map((t) => t.γ).sort((x, y) => x - y)
      expect(angles[0]).toBeCloseTo((Math.asin(0.75) * 180) / Math.PI, 9)
      expect(angles[1]).toBeCloseTo(180 - (Math.asin(0.75) * 180) / Math.PI, 9)
    }
    expect(solveTriangle({ a: 6, c: 4, α: 30 }).kind).toBe('unique')
    expect(solveTriangle({ a: 2, c: 6, α: 30 })).toEqual({ kind: 'impossible', case: 'ssw', reason: 'too-short' })
  })

  it('leaves WWW without size', () => {
    expect(solveTriangle({ α: 50, β: 60, γ: 70 })).toEqual({ kind: 'underdetermined', case: 'www' })
    expect(solveTriangle({ α: 50, β: 60, γ: 80 })).toEqual({ kind: 'impossible', case: 'www', reason: 'angle-sum' })
  })

  it('classifies triangles', () => {
    const right = unique(solveTriangle({ a: 3, b: 4, c: 5 }))
    expect(angleType(right)).toBe('right')
    expect(sideType(right)).toBe('scalene')
    const equilateral = unique(solveTriangle({ a: 5, b: 5, c: 5 }))
    expect(angleType(equilateral)).toBe('acute')
    expect(sideType(equilateral)).toBe('equilateral')
    const isosceles = unique(solveTriangle({ a: 5, b: 5, γ: 120 }))
    expect(angleType(isosceles)).toBe('obtuse')
    expect(sideType(isosceles)).toBe('isosceles')
  })

  it('places a triangle counterclockwise from its start vertex', () => {
    const t = unique(solveTriangle({ c: 6, b: 5, α: 50 }))
    const fromA = placeTriangle(t, 'A', pt(2, 2))
    expectPoint(fromA.B, 8, 2)
    const C = polarPoint(pt(2, 2), 5, 50)
    expectPoint(fromA.C, C.x, C.y)
    const fromB = placeTriangle(t, 'B', pt(1, 1))
    expect(distanceBetween(fromB.B, fromB.C)).toBeCloseTo(t.a, 9)
    expect(distanceBetween(fromB.C, fromB.A)).toBeCloseTo(t.b, 9)
    expect(distanceBetween(fromB.A, fromB.B)).toBeCloseTo(t.c, 9)
    expect(directionOf(fromB.B, fromB.C)).toBeCloseTo(0, 9)
    expect(fromB.A.y).toBeGreaterThan(1)
  })

  it('reads a triangle from its vertices', () => {
    const t = triangleFromPoints(pt(0, 0), pt(4, 0), pt(0, 3))
    expect(t?.c).toBeCloseTo(4, 9)
    expect(t?.a).toBeCloseTo(5, 9)
    expect(t?.α).toBeCloseTo(90, 9)
    expect(triangleFromPoints(pt(0, 0), pt(2, 2), pt(4, 4))).toBeUndefined()
  })
})

describe('angle input', () => {
  it('keeps positions: Greek letters become placeholders, degrees become spaces', () => {
    expect(normalizeAngleInput('γ = 180° − α')).toBe('c = 180  − a')
    expect(normalizeAngleInput('alpha + Beta')).toBe('a     + b   ')
    expect(normalizeAngleInput('Γ = Δ')).toBe('c = d')
  })

  it.each<[string, string, number]>([
    ['γ = 180 - a - b', 'latin-letter', 10],
    ['γ = 180 − ε', 'unknown-letter', 10],
    ['γ = α°', 'misplaced-degree', 5],
    ['°50', 'misplaced-degree', 0],
  ])('rejects %s', (input, code, position) => {
    try {
      normalizeAngleInput(input)
      expect.unreachable()
    } catch (e) {
      expect(e).toBeInstanceOf(TermError)
      expect((e as TermError).code).toBe(code)
      expect((e as TermError).position).toBe(position)
    }
  })

  it('reads the angle in front and the terms', () => {
    const parsed = parseAngleChain('γ = 180° − α − β = 70')
    expect(parsed.quantity).toEqual({ name: 'γ', span: { start: 0, end: 1 } })
    expect(parsed.terms).toHaveLength(2)
    expect(parsed.terms[1]?.span).toEqual({ start: 19, end: 21 })
    expect(parseAngleChain('47°').quantity).toBeUndefined()
    expect(parseAngleChain('gamma = 70').quantity?.name).toBe('γ')
  })
})

describe('checkAngleCalculation', () => {
  const key: AngleCalculationKey = {
    unknown: 'γ',
    value: 70,
    given: { α: 50, β: 60 },
    answer: 'γ = 180° − α − β = 180° − 50° − 60° = 70°',
  }

  it.each([
    'γ = 180° − α − β = 180° − 50° − 60° = 70°',
    'gamma = 180 - alpha - beta = 70',
    'γ = 180 − 50 − 60 = 70',
    'γ = 180° − (α + β) = 180° − 110° = 70°',
    'γ = α + 20° = 70°',
  ])('accepts %s', (input) => {
    expect(checkAngleCalculation(key, input)).toEqual({ kind: 'correct' })
  })

  it('asks for the calculation, the angle in front and a result', () => {
    expect(checkAngleCalculation(key, 'γ = 70°')).toMatchObject({ kind: 'wrong-form', hint: { code: 'missing-calculation' } })
    expect(checkAngleCalculation(key, '180 − 50 − 60 = 70')).toMatchObject({
      kind: 'wrong-form',
      hint: { code: 'missing-quantity' },
    })
    expect(checkAngleCalculation(key, 'α = 180 − 50 − 60 = 70')).toMatchObject({
      kind: 'wrong-form',
      hint: { code: 'wrong-quantity' },
      span: { start: 0, end: 1 },
    })
    expect(checkAngleCalculation(key, 'γ = 180 − 50 − 60')).toMatchObject({
      kind: 'wrong-form',
      hint: { code: 'unevaluated-result' },
    })
  })

  it('finds the first wrong term', () => {
    expect(checkAngleCalculation(key, 'γ = 180 − 50 − 60 = 80')).toMatchObject({
      kind: 'wrong',
      result: false,
      consistent: false,
      at: { index: 1 },
    })
    expect(checkAngleCalculation(key, 'γ = 180 + 50 − 60 = 170')).toMatchObject({
      kind: 'wrong',
      result: false,
      consistent: true,
      at: { index: 0 },
    })
  })

  it('rejects angles that are not given', () => {
    const asked = checkAngleCalculation(key, 'γ = 180 − α − γ')
    expect(asked).toMatchObject({ kind: 'invalid', error: { code: 'unknown-letter', position: 14 } })
    if (asked.kind === 'invalid') expect(asked.error.message).toContain('sollst du berechnen')
    const other = checkAngleCalculation(key, 'γ = 180 − α − δ')
    expect(other).toMatchObject({ kind: 'invalid', error: { code: 'unknown-letter' } })
    if (other.kind === 'invalid') expect(other.error.message).toContain('kennst du hier nicht')
    expect(checkAngleCalculation(key, 'γ = 180 − a − b')).toMatchObject({
      kind: 'invalid',
      error: { code: 'latin-letter' },
    })
    expect(checkAngleCalculation(key, 'γ = 70 : 0')).toMatchObject({ kind: 'invalid', error: { code: 'division-by-zero' } })
  })
})

describe('checkAngleValue', () => {
  const key = { name: 'α' as const, value: 47 }

  it.each(['47', '47°', 'α = 47°', 'alpha = 47', ' 47 ° '])('accepts %s', (input) => {
    expect(checkAngleValue(key, input)).toEqual({ kind: 'correct' })
  })

  it('explains readings on the other scale', () => {
    expect(checkAngleValue(key, '133')).toEqual({ kind: 'wrong', given: 133, mistake: 'other-scale' })
    expect(checkAngleValue(key, '48')).toEqual({ kind: 'wrong', given: 48 })
    expect(checkAngleValue({ name: 'α', value: 250 }, '110°')).toEqual({ kind: 'wrong', given: 110, mistake: 'inner-angle' })
    expect(checkAngleValue({ name: 'α', value: 250 }, '70°')).toEqual({ kind: 'wrong', given: 70, mistake: 'other-scale' })
    expect(angleMistake(90, 90)).toBeUndefined()
  })

  it('wants a single number in whole degrees and the right name', () => {
    expect(checkAngleValue(key, '47,5')).toMatchObject({ kind: 'wrong-form', hint: { code: 'whole-degrees' } })
    expect(checkAngleValue(key, '180 − 133')).toMatchObject({ kind: 'wrong-form', hint: { code: 'unevaluated-result' } })
    expect(checkAngleValue(key, 'β = 47')).toMatchObject({ kind: 'wrong-form', hint: { code: 'wrong-quantity' } })
    expect(checkAngleValue(key, 'α')).toMatchObject({ kind: 'invalid', error: { code: 'unknown-letter' } })
    expect(checkAngleValue(key, '')).toMatchObject({ kind: 'invalid', error: { code: 'empty' } })
  })
})

describe('checkDrawnAngle', () => {
  const vertex = pt(6, 5)
  const task = { vertex, leg: polarPoint(vertex, 4, 30), value: 65 }

  it('accepts the leg on either side and of any length', () => {
    expect(checkDrawnAngle(task, polarPoint(vertex, 4, 95))).toEqual({ kind: 'correct' })
    expect(checkDrawnAngle(task, polarPoint(vertex, 3, -35))).toEqual({ kind: 'correct' })
  })

  it('reports the drawn angle', () => {
    expect(checkDrawnAngle(task, polarPoint(vertex, 4, 96))).toEqual({ kind: 'wrong', measured: 66 })
    expect(checkDrawnAngle(task, polarPoint(vertex, 4, 145))).toEqual({
      kind: 'wrong',
      measured: 115,
      mistake: 'other-scale',
    })
    expect(checkDrawnAngle(task, vertex)).toEqual({ kind: 'missing' })
    expect(checkDrawnAngle(task, null)).toEqual({ kind: 'missing' })
  })

  it('checks a reflex angle by the angle between its legs', () => {
    const reflex = { vertex, leg: polarPoint(vertex, 4, 0), value: 250 }
    expect(checkDrawnAngle(reflex, polarPoint(vertex, 4, 250))).toEqual({ kind: 'correct' })
    expect(checkDrawnAngle(reflex, polarPoint(vertex, 4, 110))).toEqual({ kind: 'correct' })
  })
})

describe('checkConstructedTriangle', () => {
  const given: TriangleGiven = { c: 6, b: 5, α: 50 }
  const t = unique(solveTriangle(given))
  const placed = placeTriangle(t, 'A', pt(2, 2))

  it('accepts the triangle in any position and orientation', () => {
    expect(checkConstructedTriangle(given, placed)).toEqual({ kind: 'correct' })
    const mirrored = { ...placed, C: pt(placed.C.x, 4 - placed.C.y) }
    expect(checkConstructedTriangle(given, mirrored)).toEqual({ kind: 'correct' })
    expect(checkConstructedTriangle(given, placeTriangle(t, 'A', pt(5, 3), 137))).toEqual({ kind: 'correct' })
  })

  it('names the elements that do not match', () => {
    const wrong = { ...placed, C: polarPoint(placed.A, 5.5, 50) }
    const result = checkConstructedTriangle(given, wrong)
    expect(result.kind).toBe('wrong')
    if (result.kind === 'wrong') {
      expect(result.elements.map((check) => [check.element, check.ok])).toEqual([
        ['b', false],
        ['c', true],
        ['α', true],
      ])
      expect(result.elements[0]?.actual).toBeCloseTo(5.5, 9)
    }
  })

  it('waits for all vertices and rejects a flat triangle', () => {
    expect(checkConstructedTriangle(given, { A: placed.A, B: placed.B, C: null })).toEqual({
      kind: 'missing',
      vertices: ['C'],
    })
    expect(checkConstructedTriangle(given, { A: pt(0, 0), B: pt(6, 0), C: pt(3, 0) })).toEqual({ kind: 'degenerate' })
  })
})

describe('bisectors', () => {
  it('checks a perpendicular bisector', () => {
    const ends = [pt(2, 5), pt(8, 5)] as const
    expect(checkPerpendicularBisector(ends, [pt(5, 1), pt(5, 9)])).toEqual({ kind: 'correct' })
    expect(checkPerpendicularBisector(ends, [pt(6, 1), pt(6, 9)])).toEqual({
      kind: 'wrong',
      through: false,
      direction: true,
    })
    expect(checkPerpendicularBisector(ends, [pt(4, 4), pt(6, 6)])).toEqual({
      kind: 'wrong',
      through: true,
      direction: false,
    })
    expect(checkPerpendicularBisector(ends, null)).toEqual({ kind: 'missing' })
    expect(checkPerpendicularBisector(ends, [pt(5, 1), pt(5, 1)])).toEqual({ kind: 'missing' })
  })

  it('checks an angle bisector', () => {
    const vertex = pt(0, 0)
    const legs = [pt(5, 0), polarPoint(vertex, 5, 60)] as const
    expect(bisectorDirection(vertex, legs)).toBeCloseTo(30, 9)
    expect(bisectorDirection(vertex, [legs[1], legs[0]])).toBeCloseTo(30, 9)
    expect(checkAngleBisector(vertex, legs, [vertex, polarPoint(vertex, 3, 30)])).toEqual({ kind: 'correct' })
    expect(checkAngleBisector(vertex, legs, [polarPoint(vertex, 2, 30), polarPoint(vertex, 6, 30)])).toEqual({
      kind: 'correct',
    })
    expect(checkAngleBisector(vertex, legs, [vertex, polarPoint(vertex, 3, 120)])).toEqual({
      kind: 'wrong',
      through: true,
      direction: false,
    })
    expect(checkAngleBisector(vertex, legs, [pt(1, 0), polarPoint(pt(1, 0), 3, 30)])).toEqual({
      kind: 'wrong',
      through: false,
      direction: true,
    })
  })
})
