// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { pointNamed } from '../construction'
import { distanceBetween, samePoint, type Pt } from '../math'
import {
  buildConstructionSteps,
  constructionStepsFrame,
  constructionStepsProblems,
  constructionStepsTotal,
  describeConstructionSheet,
  describeConstructionStep,
  objectEnds,
  squareFor,
  type ConstructionStepsModel,
} from './constructionSteps'
import type { ConstructionStepsSpec, ConstructionStepsWidget } from './types'

const widget = (construction: ConstructionStepsSpec): ConstructionStepsWidget => ({ kind: 'construction-steps', construction })

const SSS = widget({ kind: 'triangle', given: { a: 4, b: 5, c: 6 } })
const SWS = widget({ kind: 'triangle', given: { b: 5, c: 6, α: 50 } })
const WSW = widget({ kind: 'triangle', given: { c: 6, α: 50, β: 60 } })
const EQUILATERAL = widget({ kind: 'triangle', given: { a: 5, b: 5, c: 5 } })
const RIGHT = widget({ kind: 'triangle', given: { a: 4, b: 3, γ: 90 } })
const PERPENDICULAR = widget({ kind: 'perpendicular-bisector', length: 6, direction: 20 })
const BISECTOR = widget({ kind: 'angle-bisector', value: 70, direction: 15 })
const ALL = [SSS, SWS, WSW, EQUILATERAL, RIGHT, PERPENDICULAR, BISECTOR]

const last = (model: ConstructionStepsModel) => constructionStepsFrame(model, constructionStepsTotal(model))
const point = (model: ConstructionStepsModel, index: number, name: string): Pt => {
  const found = pointNamed(constructionStepsFrame(model, index).state, name)
  if (!found) throw new Error(`no point ${name}`)
  return found
}

describe('constructionStepsProblems', () => {
  it('accepts SSS, SWS, WSW, equilateral and right triangles and both bisectors', () => {
    for (const w of ALL) expect(constructionStepsProblems(w)).toEqual([])
  })

  it('reports bad triangles', () => {
    const at = 'construction-steps'
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 4, b: 5 } }))).toEqual([
      `${at}: a triangle needs exactly three elements`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 4, b: 5, d: 3 } as never }))).toEqual([
      `${at}: unknown elements d (allowed: a, b, c, α, β, γ)`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 4.3, b: 5, c: 6 } }))).toEqual([
      `${at}: a must be a length in cm, whole or ,5`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { b: 5, c: 6, α: 50.5 } }))).toEqual([
      `${at}: α must be whole degrees within 1…179`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 4, b: 5, α: 30 } }))).toEqual([
      `${at}: only SSS, SWS and WSW are constructed (got SSW)`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 1, b: 1, c: 5 } }))).toEqual([
      `${at}: The elements do not give exactly one triangle`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'triangle', given: { a: 12, b: 12, c: 12 } }))).toEqual([
      `${at}: The triangle does not fit on the sheet`,
    ])
  })

  it('reports bad bisectors', () => {
    const at = 'construction-steps'
    expect(constructionStepsProblems(widget({ kind: 'perpendicular-bisector', length: 2 }))).toEqual([
      `${at}: length must be whole or ,5 within 3…8 cm`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'perpendicular-bisector', length: 6, direction: 12.5 }))).toEqual([
      `${at}: direction must be whole degrees within 0…359`,
    ])
    expect(constructionStepsProblems(widget({ kind: 'angle-bisector', value: 20 }))).toEqual([
      `${at}: value must be whole degrees within 30…150`,
    ])
    expect(constructionStepsProblems({ kind: 'construction-steps', construction: { kind: 'circle' } as never })).toEqual([
      `${at}: unknown construction "circle"`,
    ])
  })
})

describe('buildConstructionSteps', () => {
  it.each(ALL)('has the start figure and one frame per step of the worked solution (%o)', (w) => {
    const model = buildConstructionSteps(w)
    expect(model.frames).toHaveLength(model.task.steps.length + 1)
    const start = constructionStepsFrame(model, 0)
    expect(start.caption).toBe(model.task.instruction)
    expect(start.fresh).toEqual([])
    expect(start.state.objects.every((o) => o.given)).toBe(true)
    model.task.steps.forEach((step, i) => {
      const frame = constructionStepsFrame(model, i + 1)
      expect(frame.caption).toBe(step.text)
      expect(frame.note).toBe(step.note)
      // Every step keeps what was there and adds its own objects.
      const before = constructionStepsFrame(model, i).state.objects.map((o) => o.id)
      const now = frame.state.objects.map((o) => o.id)
      expect(now.slice(0, before.length)).toEqual(before)
      for (const id of now.slice(before.length)) expect(frame.fresh).toContain(id)
    })
  })

  it.each(ALL)('names every point once and keeps all lines on the sheet (%o)', (w) => {
    const model = buildConstructionSteps(w)
    const names = last(model).state.objects.flatMap((o) => (o.kind === 'point' ? [o.name] : []))
    expect(new Set(names).size).toBe(names.length)
    for (const object of last(model).state.objects) {
      if (object.kind !== 'segment' && object.kind !== 'line' && object.kind !== 'ray') continue
      expect(objectEnds(object, model.sheet)).not.toBeNull()
    }
  })

  it('constructs SSS with two circles, marks the other intersection and connects C', () => {
    const model = buildConstructionSteps(SSS)
    expect(constructionStepsTotal(model)).toBe(5)
    expect(constructionStepsFrame(model, 0).state.objects.map((o) => o.kind)).toEqual(['point'])
    const A = point(model, 1, 'A')
    const B = point(model, 1, 'B')
    expect(distanceBetween(A, B)).toBeCloseTo(6, 9)
    // Steps 2 and 3: one circle each, with its radius shown.
    expect(constructionStepsFrame(model, 2).radii.map((r) => r.text)).toEqual(['r = 5 cm'])
    expect(constructionStepsFrame(model, 3).radii.map((r) => r.text)).toEqual(['r = 4 cm'])
    expect(constructionStepsFrame(model, 4).radii).toEqual([])
    // Step 4: C and the second intersection, a mirror image of C on the other side of AB.
    const C = point(model, 4, 'C')
    const crosses = constructionStepsFrame(model, 4).crosses
    expect(crosses).toHaveLength(1)
    const other = crosses[0]?.at ?? A
    expect(samePoint(other, C)).toBe(false)
    expect(distanceBetween(other, A)).toBeCloseTo(5, 6)
    expect(distanceBetween(other, B)).toBeCloseTo(4, 6)
    expect(constructionStepsFrame(model, 4).fresh).toContain(crosses[0]?.id)
    expect(constructionStepsFrame(model, 3).crosses).toEqual([])
    expect(last(model).crosses).toEqual(crosses)
    // Step 5: two sides.
    expect(last(model).fresh).toHaveLength(2)
  })

  it('shows radius hints on the sheet, as long as the radius', () => {
    for (const w of ALL) {
      const model = buildConstructionSteps(w)
      for (const frame of model.frames) {
        for (const hint of frame.radii) {
          const radius = Number(hint.text.replace(/^r = /, '').replace(' cm', '').replace(',', '.'))
          expect(distanceBetween(hint.center, hint.end)).toBeCloseTo(radius, 9)
          for (const p of [hint.end, hint.label]) {
            expect(p.x).toBeGreaterThan(0)
            expect(p.x).toBeLessThan(model.sheet.width)
            expect(p.y).toBeGreaterThan(0)
            expect(p.y).toBeLessThan(model.sheet.height)
          }
        }
      }
    }
  })

  it('lays the set square on the leg and labels the angle in SWS', () => {
    const model = buildConstructionSteps(SWS)
    const frame = constructionStepsFrame(model, 2)
    const A = point(model, 1, 'A')
    expect(frame.square).toEqual({ center: A, rotation: 0, mark: 50 })
    const mark = frame.marks.find((m) => m.tone === 'given')
    expect(mark?.label?.letter).toBe('α')
    expect(mark?.label?.text).toBe(' = 50°')
    expect(constructionStepsFrame(model, 3).square).toBeNull()
  })

  it('lays the set square with its zero edge on BA for the angle at B in WSW', () => {
    const model = buildConstructionSteps(WSW)
    const B = point(model, 1, 'B')
    const square = constructionStepsFrame(model, 3).square
    expect(square?.center).toEqual(B)
    expect(square?.rotation).toBeCloseTo(0, 9)
    expect(square?.mark).toBeCloseTo(120, 9)
    expect(constructionStepsFrame(model, 3).marks.map((m) => m.label?.letter)).toEqual(['α', 'β'])
  })

  it('draws a right angle with the set square', () => {
    const model = buildConstructionSteps(RIGHT)
    const frame = model.frames.find((f) => f.square !== null)
    expect(frame?.square?.mark).toBeCloseTo(90, 9)
    expect(frame?.marks.some((m) => m.right && m.label?.letter === 'γ')).toBe(true)
  })

  it('constructs the perpendicular bisector through P and Q and marks M, without a cross', () => {
    const model = buildConstructionSteps(PERPENDICULAR)
    const end = last(model)
    expect(end.state.objects.some((o) => o.kind === 'line' && !o.given)).toBe(true)
    expect(pointNamed(end.state, 'M')).toBeDefined()
    expect(model.frames.every((f) => f.crosses.length === 0)).toBe(true)
    expect(constructionStepsFrame(model, 1).radii).toHaveLength(1)
  })

  it('constructs the angle bisector from the given angle, without a cross', () => {
    const model = buildConstructionSteps(BISECTOR)
    const start = constructionStepsFrame(model, 0)
    expect(start.marks.map((m) => m.label?.letter)).toEqual(['α'])
    expect(start.state.objects.filter((o) => o.kind === 'segment')).toHaveLength(2)
    expect(constructionStepsFrame(model, 2).radii).toHaveLength(2)
    const ray = last(model).state.objects.find((o) => o.kind === 'ray')
    expect(ray).toBeDefined()
    if (ray) expect(objectEnds(ray, model.sheet)?.[0]).toEqual(point(model, 0, 'S'))
    expect(model.frames.every((f) => f.crosses.length === 0)).toBe(true)
  })
})

describe('squareFor', () => {
  it('puts the zero edge on the leg that is not the free one', () => {
    const at = { x: 3, y: 3 }
    // Counterclockwise from the leg at 0°: the free leg is at 50°.
    expect(squareFor({ kind: 'angle', at, from: 0, sweep: 50 }, [{ kind: 'ray', origin: at, direction: 50 }])).toEqual({
      center: at,
      rotation: 0,
      mark: 50,
    })
    // Clockwise from the leg at 180°: the angle starts at the free leg (120°).
    expect(squareFor({ kind: 'angle', at, from: 120, sweep: 60 }, [{ kind: 'ray', origin: at, direction: 120 }])).toEqual({
      center: at,
      rotation: 0,
      mark: 120,
    })
  })
})

describe('texts', () => {
  it('announces each step with its number and note', () => {
    const model = buildConstructionSteps(SSS)
    expect(describeConstructionSheet(model)).toBe('Konstruktionsblatt, 12 mal 10 cm')
    expect(describeConstructionStep(model, 0)).toBe('')
    expect(describeConstructionStep(model, 1)).toBe('Schritt 1 von 5: Zeichne die Strecke AB mit c = 6 cm.')
    expect(describeConstructionStep(model, 4)).toMatch(/^Schritt 4 von 5: Die Kreise schneiden sich in C\. Der zweite Schnittpunkt/)
  })

  it('speaks of circles, not arcs, in the angle bisector', () => {
    const model = buildConstructionSteps(BISECTOR)
    expect(model.task.steps.map((s) => s.text).join(' ')).not.toMatch(/Kreisb/)
    expect(model.task.steps[0]?.text).toBe('Zeichne um S einen Kreis mit dem Radius 3 cm. Er schneidet die Schenkel in P und Q.')
  })
})
