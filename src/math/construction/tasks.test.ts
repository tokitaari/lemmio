// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { createRng } from '../random'
import { SERIES_LENGTH } from '../tasks'
import { ALL_SUBTOPIC_IDS, isConstructionSubtopic } from '../topics'
import { checkAngleCalculation, checkAngleValue } from './angleCalculation'
import { checkAngleBisector, checkConstructedTriangle, checkDrawnAngle, checkPerpendicularBisector } from './checks'
import { ccwAngle, curveContains, directionOf, distanceBetween, innerAngle, legAngle } from './geometry'
import {
  ANGLE_KINDS,
  buildAngleBisectorTask,
  buildDrawAngleTask,
  buildEquilateralAngleTask,
  buildExteriorAngleTask,
  buildIsoscelesTask,
  buildMeasureAngleTask,
  buildPerpendicularBisectorTask,
  buildSupplementaryTask,
  buildThirdAngleTask,
  buildTriangleConstructionTask,
  buildVerticalAngleTask,
  CONSTRUCTION_SHEET,
  CONSTRUCTION_SUBTOPIC_IDS,
  constructionGenerators,
  constructionSeriesVariants,
  generateConstructionSeries,
  generateConstructionTask,
} from './tasks'
import type { ConstructionTask, ConstructionTaskKind, Curve, Pt } from './types'

const SAMPLES = 200

const MEASURE = 'geometrie/winkel-und-dreiecke/winkel-messen'
const ANGLE_SUM = 'geometrie/winkel-und-dreiecke/winkelsumme'
const CONSTRUCTION = 'geometrie/winkel-und-dreiecke/konstruktion'
const SPECIAL = 'geometrie/winkel-und-dreiecke/besondere-konstruktionen'

type ConstructionTopic = (typeof CONSTRUCTION_SUBTOPIC_IDS)[number]

function sample(topic: ConstructionTopic, seed: number, count = SAMPLES): ConstructionTask[] {
  const rng = createRng(seed)
  return Array.from({ length: count }, () => constructionGenerators[topic](rng))
}

function onSheet(p: Pt, margin: number): boolean {
  const slack = 1e-9
  return (
    p.x >= margin - slack &&
    p.x <= CONSTRUCTION_SHEET.width - margin + slack &&
    p.y >= margin - slack &&
    p.y <= CONSTRUCTION_SHEET.height - margin + slack
  )
}

const isHalfStep = (value: number) => Number.isInteger(value * 2)

const KINDS: Readonly<Record<ConstructionTopic, readonly ConstructionTaskKind[]>> = {
  [MEASURE]: [
    'measure-angle',
    'draw-angle',
    'measure-angle',
    'angle-calculation',
    'draw-angle',
    'measure-angle',
    'angle-calculation',
    'draw-angle',
    'measure-angle',
    'draw-angle',
  ],
  [ANGLE_SUM]: Array.from({ length: 10 }, () => 'angle-calculation' as const),
  [CONSTRUCTION]: Array.from({ length: 10 }, () => 'construct-triangle' as const),
  [SPECIAL]: [
    'construct-triangle',
    'construct-triangle',
    'perpendicular-bisector',
    'angle-bisector',
    'construct-triangle',
    'perpendicular-bisector',
    'angle-bisector',
    'construct-triangle',
    'construct-triangle',
    'perpendicular-bisector',
  ],
}

describe('construction register', () => {
  it('has the four subtopics, which join ALL_SUBTOPIC_IDS only with the contents', () => {
    expect([...CONSTRUCTION_SUBTOPIC_IDS].sort()).toEqual([MEASURE, ANGLE_SUM, CONSTRUCTION, SPECIAL].sort())
    for (const id of CONSTRUCTION_SUBTOPIC_IDS) {
      expect(isConstructionSubtopic(id)).toBe(true)
      expect((ALL_SUBTOPIC_IDS as readonly string[]).includes(id)).toBe(false)
    }
    expect(isConstructionSubtopic('geometrie/vierecke-und-flaechen/dreieck')).toBe(false)
  })
})

describe.each(CONSTRUCTION_SUBTOPIC_IDS)('%s', (topic) => {
  const tasks = sample(topic, 2026)

  it('is deterministic for a given seed', () => {
    expect(sample(topic, 99, 20).map((t) => t.key)).toEqual(sample(topic, 99, 20).map((t) => t.key))
  })

  it('generates tasks of the subtopic with instruction and worked solution', () => {
    for (const task of tasks) {
      expect(task.topic, task.key).toBe(topic)
      expect(task.instruction).not.toBe('')
      expect(task.steps.length).toBeGreaterThan(0)
      for (const step of task.steps) expect(step.text).not.toBe('')
    }
  })

  it('draws figures whose angle marks match the points', () => {
    for (const task of tasks) {
      const { points, segments, angles, equal } = task.figure
      for (const [p, q] of [...segments, ...equal]) {
        expect(points[p], `${task.key}: ${p}`).toBeDefined()
        expect(points[q], `${task.key}: ${q}`).toBeDefined()
      }
      for (const mark of angles) {
        const at = points[mark.at]
        const from = points[mark.from]
        const to = points[mark.to]
        if (!at || !from || !to) throw new Error(`${task.key}: missing point of ${mark.name}`)
        expect(ccwAngle(directionOf(at, from), directionOf(at, to)), `${task.key}: ${mark.name}`).toBeCloseTo(mark.value, 6)
      }
    }
  })

  it('accepts the model answer of every task', () => {
    for (const task of tasks) {
      switch (task.kind) {
        case 'angle-calculation':
          expect(checkAngleCalculation(task.calculation, task.calculation.answer), task.key).toEqual({ kind: 'correct' })
          break
        case 'measure-angle':
          expect(checkAngleValue(task, `${task.value}°`), task.key).toEqual({ kind: 'correct' })
          break
        case 'draw-angle':
          expect(checkDrawnAngle(task, task.solution), task.key).toEqual({ kind: 'correct' })
          break
        case 'construct-triangle':
          expect(checkConstructedTriangle(task.given, task.solution), task.key).toEqual({ kind: 'correct' })
          break
        case 'perpendicular-bisector':
          expect(checkPerpendicularBisector(task.ends, task.solution), task.key).toEqual({ kind: 'correct' })
          break
        case 'angle-bisector':
          expect(checkAngleBisector(task.vertex, task.legs, [task.vertex, task.solution]), task.key).toEqual({
            kind: 'correct',
          })
          break
      }
    }
  })

  it('composes a series of 10 slot by slot without repetitions', () => {
    for (const seed of [1, 2, 3]) {
      const series = generateConstructionSeries(topic, createRng(seed))
      expect(series).toHaveLength(SERIES_LENGTH)
      expect(series.map((task) => task.kind)).toEqual(KINDS[topic])
      expect(new Set(series.map((task) => task.key)).size).toBe(SERIES_LENGTH)
    }
  })

  it('avoids excluded keys', () => {
    const rng = createRng(7)
    const first = generateConstructionTask(topic, rng)
    for (let i = 0; i < 20; i++) expect(generateConstructionTask(topic, rng, [first.key]).key).not.toBe(first.key)
  })
})

describe('angle calculations', () => {
  const calculations = [...sample(MEASURE, 5), ...sample(ANGLE_SUM, 5)].filter(
    (task) => task.kind === 'angle-calculation',
  )

  it('use whole degrees between 1° and 179°', () => {
    for (const task of calculations) {
      if (task.kind !== 'angle-calculation') continue
      const { value, given } = task.calculation
      expect(Number.isInteger(value) && value > 0 && value < 180, task.key).toBe(true)
      for (const angle of Object.values(given)) {
        expect(angle !== undefined && Number.isInteger(angle) && angle > 0 && angle < 180, task.key).toBe(true)
      }
    }
  })

  it('keep the angles of a triangle in their ranges', () => {
    for (const task of sample(ANGLE_SUM, 6)) {
      if (task.kind !== 'angle-calculation') continue
      const angles = [...Object.values(task.calculation.given), task.calculation.value]
      if (task.variant === 'third-angle') {
        for (const angle of angles) expect(angle !== undefined && angle >= 15 && angle <= 130 && angle !== 90).toBe(true)
      }
      if (task.variant === 'right') expect(angles).toContain(90)
      if (task.variant === 'isosceles-apex') expect(task.calculation.value === 60).toBe(false)
      if (task.variant === 'equilateral') expect(task.calculation.value).toBe(60)
    }
  })

  it('work out the planned examples', () => {
    const cases: [ConstructionTask, string][] = [
      [buildThirdAngleTask({ α: 50, β: 60 }), 'γ = 180° − α − β = 180° − 50° − 60° = 70°'],
      [buildThirdAngleTask({ γ: 90, α: 35 }), 'β = 180° − α − γ = 180° − 35° − 90° = 55°'],
      [buildIsoscelesTask({ base: 70 }), 'γ = 180° − 2 · α = 180° − 2 · 70° = 180° − 140° = 40°'],
      [buildIsoscelesTask({ apex: 40 }), 'α = (180° − γ) : 2 = (180° − 40°) : 2 = 140° : 2 = 70°'],
      [buildEquilateralAngleTask('β'), 'β = 180° : 3 = 60°'],
      [buildExteriorAngleTask({ α: 50, β: 60 }), 'δ = α + β = 50° + 60° = 110°'],
      [buildExteriorAngleTask({ α: 50, δ: 110 }), 'β = δ − α = 110° − 50° = 60°'],
      [buildSupplementaryTask({ α: 50 }), 'β = 180° − α = 180° − 50° = 130°'],
      [buildVerticalAngleTask('α', 50, 'γ'), 'γ = α = 50°'],
      [buildVerticalAngleTask('β', 130, 'α'), 'α = 180° − β = 180° − 130° = 50°'],
    ]
    for (const [task, answer] of cases) {
      expect(task.kind).toBe('angle-calculation')
      if (task.kind !== 'angle-calculation') continue
      expect(task.calculation.answer).toBe(answer)
      expect(task.steps[0]?.latex).toBeTruthy()
    }
    const right = buildThirdAngleTask({ γ: 90, α: 35 })
    expect(right.instruction).toContain('rechtwinklig')
    expect(() => buildThirdAngleTask({ α: 100, β: 80 })).toThrow(RangeError)
    expect(() => buildVerticalAngleTask('α', 50, 'α')).toThrow(RangeError)
  })

  it('print angle names and degrees in LaTeX', () => {
    const task = buildThirdAngleTask({ α: 50, β: 60 })
    expect(task.steps[0]?.latex).toBe(
      '\\gamma = 180^\\circ - \\alpha - \\beta = 180^\\circ - 50^\\circ - 60^\\circ = 70^\\circ',
    )
  })
})

describe('measuring and drawing', () => {
  const tasks = sample(MEASURE, 11)

  it('keep the planned ranges and the legs on the sheet', () => {
    for (const task of tasks) {
      if (task.kind !== 'measure-angle' && task.kind !== 'draw-angle') continue
      const { value } = task
      expect(Number.isInteger(value), task.key).toBe(true)
      if (task.variant.endsWith('acute')) expect(value >= 10 && value <= 89, task.key).toBe(true)
      if (task.variant.endsWith('obtuse')) expect(value >= 91 && value <= 170, task.key).toBe(true)
      if (task.variant.endsWith('reflex')) expect(value >= 190 && value <= 350 && value !== 270, task.key).toBe(true)
      if (task.variant.endsWith('any')) expect(value >= 10 && value <= 170 && value !== 90, task.key).toBe(true)
      const ends = task.kind === 'measure-angle' ? task.legs : [task.leg, task.solution]
      for (const p of [task.vertex, ...ends]) expect(onSheet(p, 0.5), task.key).toBe(true)
    }
  })

  it('put the angle between the legs', () => {
    for (const task of tasks) {
      if (task.kind !== 'measure-angle') continue
      expect(innerAngle(task.vertex, task.legs[0], task.legs[1]), task.key).toBeCloseTo(legAngle(task.value), 6)
    }
  })

  it('build fixed examples', () => {
    const measure = buildMeasureAngleTask(250, 30)
    expect(measure.kind === 'measure-angle' && checkAngleValue(measure, '250°')).toEqual({ kind: 'correct' })
    expect(measure.steps.map((step) => step.text).join(' ')).toContain('360° − 110° = 250°')
    const draw = buildDrawAngleTask(65, 30)
    expect(draw.instruction).toBe('Trage im Punkt S an den Schenkel SP den Winkel α = 65° an.')
    expect(() => buildMeasureAngleTask(180)).toThrow(RangeError)
  })
})

describe('constructions', () => {
  const triangles = [...sample(CONSTRUCTION, 12), ...sample(SPECIAL, 12)].flatMap((task) =>
    task.kind === 'construct-triangle' ? [task] : [],
  )

  it('fit on the sheet and start on the 0,5-cm grid', () => {
    for (const task of triangles) {
      for (const p of Object.values(task.solution)) expect(onSheet(p, 1), task.key).toBe(true)
      const start = task.solution[task.start.vertex]
      expect(start).toEqual(task.start.at)
      expect(isHalfStep(task.start.at.x) && isHalfStep(task.start.at.y), task.key).toBe(true)
      expect(task.figure.points[task.start.vertex]).toEqual(task.start.at)
    }
  })

  it('keep the given elements in their ranges and the angles at 15° or more', () => {
    for (const task of triangles) {
      const { given, triangle } = task
      for (const side of ['a', 'b', 'c'] as const) {
        const value = given[side]
        if (value !== undefined) expect(isHalfStep(value) && value >= 2 && value <= 8, task.key).toBe(true)
      }
      for (const angle of ['α', 'β', 'γ'] as const) {
        const value = given[angle]
        if (value !== undefined) expect(Number.isInteger(value) && value >= 20 && value <= 130, task.key).toBe(true)
      }
      expect(Math.min(triangle.α, triangle.β, triangle.γ), task.key).toBeGreaterThanOrEqual(15 - 1e-9)
      const right = Object.values(given).includes(90)
      const equilateral = given.a !== undefined && given.a === given.b && given.b === given.c
      expect(task.topic === SPECIAL, task.key).toBe(right || equilateral)
    }
  })

  it('draw every circle and free leg through the last vertex', () => {
    for (const task of triangles) {
      const last = task.steps.flatMap((step) => step.actions).filter((action) => action.kind === 'point').at(-1)
      if (!last || last.kind !== 'point') throw new Error(`${task.key}: no constructed point`)
      for (const action of task.steps.flatMap((step) => step.actions)) {
        if (action.kind !== 'circle' && action.kind !== 'ray') continue
        expect(curveContains(action as Curve, last.at), `${task.key}: ${action.kind}`).toBe(true)
      }
    }
  })

  it('construct the planned examples', () => {
    const sss = buildTriangleConstructionTask({ a: 4, b: 5, c: 6 })
    expect(sss.topic).toBe(CONSTRUCTION)
    expect(sss.instruction).toBe('Konstruiere das Dreieck ABC mit a = 4 cm, b = 5 cm und c = 6 cm. Der Punkt A ist schon eingezeichnet.')
    expect(sss.steps.map((step) => step.text)).toEqual([
      'Zeichne die Strecke AB mit c = 6 cm.',
      'Zeichne um A einen Kreis mit dem Radius b = 5 cm.',
      'Zeichne um B einen Kreis mit dem Radius a = 4 cm.',
      'Die Kreise schneiden sich in C.',
      'Verbinde C mit A und mit B.',
    ])
    const sws = buildTriangleConstructionTask({ a: 4.5, b: 6, γ: 40 })
    expect(sws.kind === 'construct-triangle' && sws.start.vertex).toBe('C')
    expect(sws.steps[1]?.text).toBe('Trage in C mit dem Geodreieck den Winkel γ = 40° an CA an.')
    const wsw = buildTriangleConstructionTask({ a: 5, β: 50, γ: 60 })
    expect(wsw.kind === 'construct-triangle' && wsw.start.vertex).toBe('B')
    expect(wsw.steps.at(-1)?.text).toBe('Die freien Schenkel schneiden sich in A.')
    const right = buildTriangleConstructionTask({ a: 4, b: 3, γ: 90 })
    expect(right.topic).toBe(SPECIAL)
    expect(right.instruction).toContain('rechtwinklige Dreieck ABC mit γ = 90°, a = 4 cm und b = 3 cm')
    expect(right.steps[1]?.text).toBe('Zeichne in C mit dem Geodreieck einen rechten Winkel an CA (γ = 90°).')
    const equilateral = buildTriangleConstructionTask({ a: 5.5, b: 5.5, c: 5.5 })
    expect(equilateral.instruction).toContain('gleichseitige Dreieck ABC mit der Seitenlänge 5,5 cm')
    expect(() => buildTriangleConstructionTask({ a: 4, b: 5, α: 30 })).toThrow(RangeError)
    expect(() => buildTriangleConstructionTask({ a: 2, b: 3, c: 6 })).toThrow(RangeError)
  })

  it('construct perpendicular and angle bisectors on the sheet', () => {
    for (const task of sample(SPECIAL, 13)) {
      if (task.kind === 'perpendicular-bisector') {
        const [A, B] = task.ends
        const length = distanceBetween(A, B)
        expect(isHalfStep(Math.round(length * 1e6) / 1e6) && length >= 3 - 1e-9 && length <= 8 + 1e-9, task.key).toBe(true)
        for (const p of [A, B, ...task.solution]) expect(onSheet(p, 0.5), task.key).toBe(true)
        for (const p of task.solution) expect(distanceBetween(p, A)).toBeCloseTo(distanceBetween(p, B), 9)
      }
      if (task.kind === 'angle-bisector') {
        expect(Number.isInteger(task.value) && task.value >= 30 && task.value <= 150, task.key).toBe(true)
        for (const p of [task.vertex, ...task.legs, task.solution]) expect(onSheet(p, 0.5), task.key).toBe(true)
        expect(innerAngle(task.vertex, task.legs[0], task.solution)).toBeCloseTo(task.value / 2, 6)
      }
    }
    expect(buildPerpendicularBisectorTask(6).steps[0]?.text).toBe('Zeichne um A einen Kreis mit dem Radius r = 4 cm.')
    expect(buildAngleBisectorTask(70).steps.at(-1)?.note).toBe('Er teilt den Winkel von 70° in zwei Winkel von je 35°.')
  })
})

describe('series options', () => {
  it('keeps the angle subtopics and empties the construction subtopics for ANGLE_KINDS', () => {
    expect(constructionSeriesVariants(MEASURE, { kinds: ANGLE_KINDS })).toEqual(constructionSeriesVariants(MEASURE))
    expect(constructionSeriesVariants(ANGLE_SUM, { kinds: ANGLE_KINDS })).toEqual(constructionSeriesVariants(ANGLE_SUM))
    expect(constructionSeriesVariants(CONSTRUCTION, { kinds: ANGLE_KINDS })).toEqual([])
    expect(generateConstructionSeries(SPECIAL, createRng(1), { kinds: ANGLE_KINDS })).toEqual([])
  })

  it('replaces slots of other kinds by allowed slots in turn', () => {
    const onlyMeasure = constructionSeriesVariants(MEASURE, { kinds: ['measure-angle'] })
    expect(onlyMeasure).toEqual([
      'measure-acute',
      'measure-acute',
      'measure-obtuse',
      'measure-obtuse',
      'measure-reflex',
      'measure-reflex',
      'measure-any',
      'measure-acute',
      'measure-any',
      'measure-obtuse',
    ])
  })

  it('rejects unknown subtopics', () => {
    expect(() => generateConstructionTask('algebra/terme/ausmultiplizieren', createRng(1))).toThrow()
  })
})
