import { useState, type ReactNode } from 'react'
import ConstructionBoard from '../../components/construction/ConstructionBoard'
import { createBoard, drawnObjects, pointNamed, type BoardObject, type BoardState } from '../../construction'
import {
  buildAngleBisectorTask,
  buildPerpendicularBisectorTask,
  buildTriangleConstructionTask,
  checkAngleBisector,
  checkConstructedTriangle,
  checkPerpendicularBisector,
  polarPoint,
  pt,
  type BisectorCheckResult,
  type ConstructionTask,
  type Pt,
} from '../../math'

/**
 * Demo of the construction board at /dev/konstruktion, for checking it in
 * both themes and at 360 px. Like /dev/karten it exists only in the dev
 * server. Each board shows below it what the checks of the math core say.
 */
export default function ConstructionDemo() {
  return (
    <>
      <h1>Konstruktions-Demo</h1>
      <p className="lead">
        Nur im Dev-Server sichtbar. Werkzeug wählen, dann an einem Punkt oder Schnittpunkt beginnen: ziehen oder zweimal
        tippen. Mit der Tastatur: Blatt anwählen, Pfeiltasten und Enter.
      </p>
      <Triangle />
      <PerpendicularBisector />
      <AngleBisector />
      <FreeSheet />
    </>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="panel">
      <h2 id={id}>{title}</h2>
      <figure className="widget">{children}</figure>
    </section>
  )
}

function expectKind<K extends ConstructionTask['kind']>(task: ConstructionTask, kind: K): Extract<ConstructionTask, { kind: K }> {
  if (task.kind !== kind) throw new Error(`expected ${kind}`)
  return task as Extract<ConstructionTask, { kind: K }>
}

const TRIANGLE = expectKind(buildTriangleConstructionTask({ a: 4, b: 5, c: 6 }), 'construct-triangle')
const PERPENDICULAR = expectKind(buildPerpendicularBisectorTask(6, 20), 'perpendicular-bisector')
const BISECTOR = expectKind(buildAngleBisectorTask(70, 15), 'angle-bisector')

/** Two points of the last line, segment or ray the learner drew. */
function lastLine(state: BoardState): readonly [Pt, Pt] | null {
  const found = drawnObjects(state)
    .filter((o): o is Exclude<BoardObject, { kind: 'point' | 'circle' }> => o.kind !== 'point' && o.kind !== 'circle')
    .at(-1)
  if (!found) return null
  if (found.kind === 'segment') return [found.from, found.to]
  if (found.kind === 'line') return found.through
  return [found.origin, polarPoint(found.origin, 1, found.direction)]
}

function bisectorText(result: BisectorCheckResult, what: string): string {
  switch (result.kind) {
    case 'correct':
      return `Die letzte Linie ist die ${what}.`
    case 'missing':
      return 'Noch keine Linie gezeichnet.'
    case 'wrong':
      return `Die letzte Linie ist nicht die ${what} (${result.through ? 'Punkt ok' : 'Punkt nicht ok'}, ${
        result.direction ? 'Richtung ok' : 'Richtung nicht ok'
      }).`
  }
}

/** SSS from A: c = 6 cm, b = 5 cm, a = 4 cm; the learner names B and C. */
function Triangle() {
  const [state, setState] = useState(() => createBoard(TRIANGLE.figure))
  const result = checkConstructedTriangle(TRIANGLE.given, {
    A: pointNamed(state, 'A'),
    B: pointNamed(state, 'B'),
    C: pointNamed(state, 'C'),
  })
  const text =
    result.kind === 'correct'
      ? 'Das Dreieck ABC stimmt.'
      : result.kind === 'missing'
        ? `Noch ohne Namen: ${result.vertices.join(', ')}.`
        : result.kind === 'degenerate'
          ? 'A, B und C liegen auf einer Geraden.'
          : `Nicht ok: ${result.elements
              .filter((e) => !e.ok)
              .map((e) => e.element)
              .join(', ')}.`
  return (
    <Section id="sss" title="Dreieck aus a = 4 cm, b = 5 cm, c = 6 cm (SSS)">
      <p>{TRIANGLE.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} pointNames={['B', 'C']} label="Dreieck SSS" />
      <figcaption className="area-caption">Prüfung: {text}</figcaption>
    </Section>
  )
}

function PerpendicularBisector() {
  const [state, setState] = useState(() => createBoard(PERPENDICULAR.figure))
  const text = bisectorText(checkPerpendicularBisector(PERPENDICULAR.ends, lastLine(state)), 'Mittelsenkrechte')
  return (
    <Section id="mittelsenkrechte" title="Mittelsenkrechte">
      <p>{PERPENDICULAR.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} label="Mittelsenkrechte" />
      <figcaption className="area-caption">Prüfung: {text}</figcaption>
    </Section>
  )
}

function AngleBisector() {
  const [state, setState] = useState(() => createBoard(BISECTOR.figure))
  const text = bisectorText(checkAngleBisector(BISECTOR.vertex, BISECTOR.legs, lastLine(state)), 'Winkelhalbierende')
  return (
    <Section id="winkelhalbierende" title="Winkelhalbierende">
      <p>{BISECTOR.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} label="Winkelhalbierende" />
      <figcaption className="area-caption">Prüfung: {text}</figcaption>
    </Section>
  )
}

/** A sheet with one point M in the middle; points can be named P, Q, R. */
function FreeSheet() {
  const [state, setState] = useState(() =>
    createBoard({ points: { M: pt(6, 5) }, segments: [], equal: [], angles: [] }),
  )
  return (
    <Section id="frei" title="Freies Blatt">
      <ConstructionBoard state={state} onChange={setState} pointNames={['P', 'Q', 'R']} label="Freies Blatt" />
      <figcaption className="area-caption">Gezeichnet: {drawnObjects(state).length} Objekte.</figcaption>
    </Section>
  )
}
