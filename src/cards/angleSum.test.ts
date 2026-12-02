// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  ANGLE_SUM_HEIGHT,
  angleSumAnnouncement,
  angleSumKey,
  angleSumLayout,
  angleSumLine,
  angleSumProblems,
  angleSumSpecs,
  angleSumValueText,
  anglesOf,
  apexOf,
  buildAngleSum,
  describeAngleSum,
  isAllowedApex,
  moveApex,
  reachableValues,
  reachesTarget,
  snapApex,
  triangleKindText,
  type AngleSumAngles,
} from './angleSum'
import type { AngleSumWidget } from './types'

const widget = (extra: Partial<AngleSumWidget> = {}): AngleSumWidget => ({ kind: 'angle-sum', start: { α: 50, β: 60 }, ...extra })
const model = buildAngleSum(widget())

describe('angle-sum checks', () => {
  it('accepts the default widget, targets and other lengths of AB', () => {
    expect(angleSumProblems(widget())).toEqual([])
    expect(angleSumProblems(widget({ c: 4.5, start: { α: 110, β: 30 } }))).toEqual([])
    expect(angleSumProblems(widget({ target: { angle: 'γ', value: 90 } }))).toEqual([])
  })

  it('reports lengths, angles, the area of C and targets', () => {
    expect(angleSumProblems(widget({ c: 4.3 }))).toEqual(['angle-sum: c must be a length in cm, whole or ,5, within 4…7'])
    expect(angleSumProblems(widget({ c: 8 }))).toEqual(['angle-sum: c must be a length in cm, whole or ,5, within 4…7'])
    expect(angleSumProblems(widget({ start: { α: 50.5, β: 60 } }))).toEqual(['angle-sum: start angles must be whole degrees'])
    expect(angleSumProblems(widget({ start: { α: 100, β: 75 } }))).toEqual([
      'angle-sum: every angle (also γ = 5°) must be at least 10°',
    ])
    expect(angleSumProblems(widget({ start: { α: 85, β: 85 } }))).toEqual([
      'angle-sum: C lies outside its area (at most 2.5 cm beside AB, 1…6 cm above it)',
    ])
    expect(angleSumProblems(widget({ target: { angle: 'γ', value: 70 } }))).toEqual(['angle-sum: target equals the start value'])
    expect(angleSumProblems(widget({ target: { angle: 'γ', value: 150 } }))).toEqual(['angle-sum: target γ = 150° cannot be reached'])
    expect(angleSumProblems(widget({ target: { angle: 'α', value: 40.5 } }))).toEqual(['angle-sum: target must be whole degrees'])
  })

  it('knows which values can be reached', () => {
    const γ = reachableValues(6, 'γ')
    expect(Math.min(...γ)).toBe(21)
    expect(Math.max(...γ)).toBe(143)
    expect(γ.has(90)).toBe(true)
    expect(Math.min(...reachableValues(6, 'α'))).toBe(10)
  })
})

describe('angle-sum geometry', () => {
  it('builds the model with a fixed frame around the area of C', () => {
    expect(model.c).toBe(6)
    expect(model.B).toEqual({ x: 6, y: 0 })
    expect(model.area).toEqual({ minX: -2.5, maxX: 8.5, minY: 1, maxY: 6 })
    expect(model.bounds).toEqual({ minX: -3.8, maxX: 9.8, minY: -1.3, maxY: 7.3 })
    expect(model.start).toEqual({ α: 50, β: 60, γ: 70 })
  })

  it('places C where the legs from A and B meet', () => {
    const C = apexOf(6, { α: 50, β: 60 })
    expect(C.x).toBeCloseTo(3.5544, 3)
    expect(C.y).toBeCloseTo(4.2359, 3)
    const right = apexOf(6, { α: 45, β: 45 })
    expect(right.x).toBeCloseTo(3, 9)
    expect(right.y).toBeCloseTo(3, 9)
    expect(isAllowedApex(6, 45, 45)).toBe(true)
    expect(isAllowedApex(6, 85, 85)).toBe(false)
    expect(isAllowedApex(6, 5, 60)).toBe(false)
  })

  it('snaps the pointer to whole degrees and keeps C in its area', () => {
    expect(snapApex(model, { x: 3, y: 3 }, model.start)).toEqual({ α: 45, β: 45, γ: 90 })
    const far = snapApex(model, { x: 20, y: 20 }, model.start)
    const C = apexOf(6, far)
    expect(C.x).toBeLessThanOrEqual(8.5 + 1e-6)
    expect(C.y).toBeLessThanOrEqual(6 + 1e-6)
    const below = snapApex(model, { x: 3, y: -5 }, model.start)
    expect(apexOf(6, below).y).toBeGreaterThanOrEqual(ANGLE_SUM_HEIGHT[0] - 1e-6)
    expect(below.α + below.β + below.γ).toBe(180)
  })

  it('moves C with the arrow keys in their direction, in whole degrees', () => {
    expect(moveApex(model, model.start, 'right')).toEqual({ kind: 'moved', angles: { α: 48, β: 63, γ: 69 } })
    expect(moveApex(model, model.start, 'up')).toEqual({ kind: 'moved', angles: { α: 52, β: 61, γ: 67 } })
    const from = apexOf(6, model.start)
    for (const [key, dx, dy] of [
      ['left', -1, 0],
      ['right', 1, 0],
      ['up', 0, 1],
      ['down', 0, -1],
    ] as const) {
      const move = moveApex(model, model.start, key)
      if (move.kind !== 'moved') throw new Error(key)
      const to = apexOf(6, move.angles)
      expect((to.x - from.x) * dx + (to.y - from.y) * dy, key).toBeGreaterThan(0)
    }
  })

  it('stops at the edge of the area and goes back with Home', () => {
    let angles: AngleSumAngles = model.start
    let steps = 0
    for (;;) {
      const move = moveApex(model, angles, 'up')
      if (move.kind === 'edge') break
      angles = move.angles
      steps++
      expect(steps).toBeLessThan(30)
    }
    expect(apexOf(6, angles).y).toBeLessThanOrEqual(6 + 1e-6)
    expect(moveApex(model, angles, 'home')).toEqual({ kind: 'moved', angles: model.start })
    expect(moveApex(model, model.start, 'home')).toEqual({ kind: 'edge' })
  })

  it('maps keys', () => {
    expect(angleSumKey('ArrowLeft')).toBe('left')
    expect(angleSumKey('Home')).toBe('home')
    expect(angleSumKey('End')).toBeNull()
  })

  it('lays out the arcs inside the triangle with the names only', () => {
    expect(angleSumSpecs(model, model.start).map((s) => [s.id, Math.round(s.from), s.sweep])).toEqual([
      ['α', 0, 50],
      ['β', 120, 60],
      ['γ', 230, 70],
    ])
    const layout = angleSumLayout(model, model.start)
    expect(layout.marks.map((m) => [m.label?.letter, m.label?.text])).toEqual([
      ['α', ''],
      ['β', ''],
      ['γ', ''],
    ])
    expect(layout.names).toHaveLength(3)
    // A's name stays left of A, B's right of B, C's above C.
    expect(layout.names[0]!.at.x).toBeLessThan(0)
    expect(layout.names[1]!.at.x).toBeGreaterThan(6)
    expect(layout.names[2]!.at.y).toBeGreaterThan(layout.C.y)
  })
})

describe('angle-sum texts', () => {
  it('writes the values, the sum and the kind of triangle', () => {
    expect(angleSumValueText(model.start)).toBe('α = 50°, β = 60°, γ = 70°')
    expect(angleSumLine(model.start)).toBe('α + β + γ = 50° + 60° + 70° = 180°')
    expect(triangleKindText(anglesOf(50, 60))).toBe('Das Dreieck ist spitzwinklig.')
    expect(triangleKindText(anglesOf(45, 45))).toBe('Das Dreieck ist rechtwinklig (γ = 90°) und gleichschenklig (α = β).')
    expect(triangleKindText(anglesOf(110, 30))).toBe('Das Dreieck ist stumpfwinklig (α = 110°).')
    expect(triangleKindText(anglesOf(60, 60))).toBe('Das Dreieck ist spitzwinklig und gleichseitig.')
    expect(triangleKindText(anglesOf(40, 70))).toBe('Das Dreieck ist spitzwinklig und gleichschenklig (β = γ).')
    expect(describeAngleSum(buildAngleSum(widget({ c: 4.5 })))).toBe('Dreieck ABC mit AB = 4,5 cm; A und B fest, C ziehbar')
  })

  it('announces a move and a reached target', () => {
    const withTarget = buildAngleSum(widget({ target: { angle: 'α', value: 48 } }))
    expect(angleSumAnnouncement(withTarget, model.start)).toBe('α = 50°, β = 60°, γ = 70°. Summe 180°. Das Dreieck ist spitzwinklig.')
    const moved = anglesOf(48, 63)
    expect(reachesTarget(withTarget, moved)).toBe(true)
    expect(angleSumAnnouncement(withTarget, moved)).toBe(
      'α = 48°, β = 63°, γ = 69°. Summe 180°. Das Dreieck ist spitzwinklig. Geschafft: α = 48°.',
    )
  })
})
