import { angleNameToLatex, degreesLatex, degreesText } from './angleCalculation'
import { directionOf, legAngle, midpointOf, normalizeDegrees, polarPoint } from './geometry'
import { ANGLE_AT, NEXT_VERTEX, SIDE_FROM, triangleCase } from './triangle'
import type {
  AngleName,
  ConstructionAction,
  ConstructionStep,
  Pt,
  TriangleElement,
  TriangleGiven,
  VertexName,
} from './types'

/** `6,5` */
export function decimalText(value: number): string {
  return String(value).replace('.', ',')
}

/** `6,5 cm` */
export function cmText(value: number): string {
  return `${decimalText(value)} cm`
}

/** `6{,}5\,\text{cm}` */
export function cmLatex(value: number): string {
  return `${String(value).replace('.', '{,}')}\\,\\text{cm}`
}

function isSide(element: TriangleElement): element is 'a' | 'b' | 'c' {
  return element === 'a' || element === 'b' || element === 'c'
}

/** `c = 6 cm`, `α = 50°` */
export function elementText(element: TriangleElement, value: number): string {
  return isSide(element) ? `${element} = ${cmText(value)}` : `${element} = ${degreesText(value)}`
}

export function elementLatex(element: TriangleElement, value: number): string {
  return isSide(element)
    ? `${element} = ${cmLatex(value)}`
    : `${angleNameToLatex(element)} = ${degreesLatex(value)}`
}

function step(text: string, actions: readonly ConstructionAction[], note?: string): ConstructionStep {
  return note === undefined ? { text, actions } : { text, note, actions }
}

/** Value of a given element; the generators only ask for elements that are given. */
function value(given: TriangleGiven, element: TriangleElement): number {
  const found = given[element]
  if (found === undefined) throw new RangeError(`Missing element ${element}`)
  return found
}

/** "Trage in A den Winkel α = 50° an AB an." with the angle mark and the free leg. */
function angleStep(
  at: VertexName,
  other: VertexName,
  name: AngleName,
  angle: number,
  points: Readonly<Record<VertexName, Pt>>,
  counterclockwise: boolean,
): ConstructionStep {
  const base = directionOf(points[at], points[other])
  const free = normalizeDegrees(counterclockwise ? base + angle : base - angle)
  const actions: ConstructionAction[] = [
    { kind: 'angle', at: points[at], from: counterclockwise ? base : free, sweep: angle },
    { kind: 'ray', origin: points[at], direction: free },
  ]
  const text =
    angle === 90
      ? `Zeichne in ${at} mit dem Geodreieck einen rechten Winkel an ${at}${other} (${name} = 90°).`
      : `Trage in ${at} mit dem Geodreieck den Winkel ${name} = ${degreesText(angle)} an ${at}${other} an.`
  return step(text, actions)
}

/**
 * Worked construction of a triangle from SSS, SWS or WSW, starting at
 * `start` with the side to the next vertex, the third vertex above
 * (`points` = model position).
 */
export function triangleConstructionSteps(
  given: TriangleGiven,
  start: VertexName,
  points: Readonly<Record<VertexName, Pt>>,
): ConstructionStep[] {
  const P = start
  const Q = NEXT_VERTEX[P]
  const R = NEXT_VERTEX[Q]
  const base = SIDE_FROM[P]
  const first = step(`Zeichne die Strecke ${P}${Q} mit ${elementText(base, value(given, base))}.`, [
    { kind: 'point', name: P, at: points[P] },
    { kind: 'segment', from: points[P], to: points[Q] },
    { kind: 'point', name: Q, at: points[Q] },
  ])
  const otherSide =
    'Der zweite Schnittpunkt auf der anderen Seite ergibt ein deckungsgleiches Dreieck; er ist genauso richtig.'

  switch (triangleCase(given)) {
    case 'sss': {
      const toR = SIDE_FROM[R]
      const fromQ = SIDE_FROM[Q]
      return [
        first,
        step(`Zeichne um ${P} einen Kreis mit dem Radius ${elementText(toR, value(given, toR))}.`, [
          { kind: 'circle', center: points[P], radius: value(given, toR) },
        ]),
        step(`Zeichne um ${Q} einen Kreis mit dem Radius ${elementText(fromQ, value(given, fromQ))}.`, [
          { kind: 'circle', center: points[Q], radius: value(given, fromQ) },
        ]),
        step(`Die Kreise schneiden sich in ${R}.`, [{ kind: 'point', name: R, at: points[R] }], otherSide),
        step(`Verbinde ${R} mit ${P} und mit ${Q}.`, [
          { kind: 'segment', from: points[R], to: points[P] },
          { kind: 'segment', from: points[R], to: points[Q] },
        ]),
      ]
    }
    case 'sws': {
      const angle = ANGLE_AT[P]
      const toR = SIDE_FROM[R]
      return [
        first,
        angleStep(P, Q, angle, value(given, angle), points, true),
        step(
          `Zeichne um ${P} einen Kreis mit dem Radius ${elementText(toR, value(given, toR))}. Er schneidet den freien Schenkel in ${R}.`,
          [
            { kind: 'circle', center: points[P], radius: value(given, toR) },
            { kind: 'point', name: R, at: points[R] },
          ],
          `Auf der anderen Seite von ${P}${Q} angetragen, ergibt sich ein deckungsgleiches Dreieck.`,
        ),
        step(`Verbinde ${R} mit ${Q}.`, [{ kind: 'segment', from: points[R], to: points[Q] }]),
      ]
    }
    case 'wsw': {
      const atP = ANGLE_AT[P]
      const atQ = ANGLE_AT[Q]
      return [
        first,
        angleStep(P, Q, atP, value(given, atP), points, true),
        angleStep(Q, P, atQ, value(given, atQ), points, false),
        step(`Die freien Schenkel schneiden sich in ${R}.`, [
          { kind: 'point', name: R, at: points[R] },
          { kind: 'segment', from: points[R], to: points[P] },
          { kind: 'segment', from: points[R], to: points[Q] },
        ]),
      ]
    }
    default:
      throw new RangeError('Only SSS, SWS and WSW are constructed')
  }
}

/**
 * Worked construction of the perpendicular bisector of AB with radius
 * `radius`; `solution` = the intersection points of the circles.
 */
export function perpendicularBisectorSteps(
  ends: readonly [Pt, Pt],
  radius: number,
  solution: readonly [Pt, Pt],
): ConstructionStep[] {
  const [A, B] = ends
  const middle = midpointOf(A, B)
  const direction = directionOf(solution[0], solution[1])
  return [
    step(
      `Zeichne um A einen Kreis mit dem Radius r = ${cmText(radius)}.`,
      [{ kind: 'circle', center: A, radius }],
      'Der Radius muss größer sein als die halbe Strecke AB, sonst schneiden sich die Kreise nicht.',
    ),
    step('Zeichne um B einen Kreis mit demselben Radius.', [{ kind: 'circle', center: B, radius }]),
    step('Die Kreise schneiden sich in zwei Punkten P und Q.', [
      { kind: 'point', name: 'P', at: solution[0] },
      { kind: 'point', name: 'Q', at: solution[1] },
    ]),
    step(
      'Die Gerade durch P und Q ist die Mittelsenkrechte von AB.',
      [
        { kind: 'line', point: solution[0], direction },
        { kind: 'point', name: 'M', at: middle },
      ],
      'Sie steht senkrecht auf AB und geht durch die Mitte M der Strecke.',
    ),
  ]
}

/**
 * Worked construction of the bisector of the angle at `vertex` (legs to
 * `legs`, angle `value` < 180°) with full circles of radius `radius`, as
 * they are drawn on the board.
 */
export function angleBisectorSteps(vertex: Pt, legs: readonly [Pt, Pt], value: number, radius: number): ConstructionStep[] {
  const P = polarPoint(vertex, radius, directionOf(vertex, legs[0]))
  const Q = polarPoint(vertex, radius, directionOf(vertex, legs[1]))
  const R = { x: P.x + Q.x - vertex.x, y: P.y + Q.y - vertex.y }
  return [
    step(`Zeichne um S einen Kreis mit dem Radius ${cmText(radius)}. Er schneidet die Schenkel in P und Q.`, [
      { kind: 'circle', center: vertex, radius },
      { kind: 'point', name: 'P', at: P },
      { kind: 'point', name: 'Q', at: Q },
    ]),
    step(`Zeichne um P und um Q Kreise mit demselben Radius ${cmText(radius)}. Sie schneiden sich in R.`, [
      { kind: 'circle', center: P, radius },
      { kind: 'circle', center: Q, radius },
      { kind: 'point', name: 'R', at: R },
    ]),
    step(
      'Der Strahl von S durch R ist die Winkelhalbierende.',
      [{ kind: 'ray', origin: vertex, direction: directionOf(vertex, R) }],
      `Er teilt den Winkel von ${degreesText(value)} in zwei Winkel von je ${decimalText(value / 2)}°.`,
    ),
  ]
}

/** Worked measurement of the angle at S from SP counterclockwise to SQ. */
export function measureSteps(name: AngleName, value: number, vertex: Pt, legs: readonly [Pt, Pt]): ConstructionStep[] {
  const mark: ConstructionAction = { kind: 'angle', at: vertex, from: directionOf(vertex, legs[0]), sweep: value }
  const lay = 'Lege das Geodreieck so an, dass seine Mitte auf dem Scheitel S liegt und die Nullkante auf dem Schenkel SP.'
  if (value <= 180) {
    const kind = value < 90 ? 'spitz, also kleiner als 90°' : 'stumpf, also größer als 90° und kleiner als 180°'
    return [
      step(lay, []),
      {
        text: `Lies auf der Skala ab, die bei SP mit 0° beginnt: ${name} = ${degreesText(value)}.`,
        latex: `${angleNameToLatex(name)} = ${degreesLatex(value)}`,
        note: `Der Winkel ist ${kind}.`,
        actions: [mark],
      },
    ]
  }
  const inner = 360 - value
  return [
    step(
      'Der Winkel ist überstumpf, also größer als 180°. Miss zuerst den Winkel zwischen den Schenkeln auf der anderen Seite.',
      [],
    ),
    step(`${lay.replace('SP', 'SQ')} Du liest ${degreesText(inner)} ab.`, []),
    {
      text: `${name} = 360° − ${degreesText(inner)} = ${degreesText(value)}`,
      latex: `${angleNameToLatex(name)} = 360^\\circ - ${degreesLatex(inner)} = ${degreesLatex(value)}`,
      note: 'Ein voller Winkel hat 360°.',
      actions: [mark],
    },
  ]
}

/** Worked drawing of the angle `value` at S on the leg SP (counterclockwise). */
export function drawAngleSteps(name: AngleName, value: number, vertex: Pt, leg: Pt, solution: Pt): ConstructionStep[] {
  const base = directionOf(vertex, leg)
  const actions: ConstructionAction[] = [
    { kind: 'angle', at: vertex, from: base, sweep: value },
    { kind: 'segment', from: vertex, to: solution },
  ]
  const lay = 'Lege das Geodreieck mit der Mitte auf S und mit der Nullkante auf den Schenkel SP.'
  if (value <= 180) {
    return [
      step(lay, []),
      step(
        `Markiere auf der Skala, die bei SP mit 0° beginnt, die Stelle ${degreesText(value)} und verbinde sie mit S.`,
        actions,
        `So entsteht ${name} = ${degreesText(value)}. Du kannst den Winkel auch auf der anderen Seite von SP antragen.`,
      ),
    ]
  }
  const inner = legAngle(value)
  return [
    {
      text: `360° − ${degreesText(value)} = ${degreesText(inner)}: Zeichne zuerst einen Winkel von ${degreesText(inner)}.`,
      latex: `360^\\circ - ${degreesLatex(value)} = ${degreesLatex(inner)}`,
      note: 'Ein überstumpfer Winkel und der Winkel zwischen seinen Schenkeln ergeben zusammen 360°.',
      actions: [],
    },
    step(lay, []),
    step(
      `Markiere die Stelle ${degreesText(inner)} und verbinde sie mit S. Der überstumpfe Winkel ${name} = ${degreesText(value)} liegt auf der anderen Seite.`,
      actions,
    ),
  ]
}
