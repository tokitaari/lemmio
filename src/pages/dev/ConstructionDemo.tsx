import { useState, type ReactNode } from 'react'
import ConstructionBoard from '../../components/construction/ConstructionBoard'
import { createBoard, drawnObjects, pointNamed, type BoardObject, type BoardState } from '../../construction'
import {
  buildAngleBisectorTask,
  buildDrawAngleTask,
  buildMeasureAngleTask,
  buildPerpendicularBisectorTask,
  buildTriangleConstructionTask,
  checkAngleBisector,
  checkConstructedTriangle,
  checkDrawnAngle,
  checkPerpendicularBisector,
  polarPoint,
  pt,
  type BisectorCheckResult,
  type ConstructionTask,
  type Pt,
} from '../../math'
import { namesToGive } from '../../practice/constructionSession'

/**
 * Demo of the construction board at /dev/konstruktion, for checking it in
 * both themes and at 360 px. Like /dev/karten it exists only in the dev
 * server. Each board shows below it what the checks of the math core say.
 * Since sub-task 3 with the set square: measuring (read only), drawing
 * angles, and triangles from SWS, WSW and with a right angle.
 */
export default function ConstructionDemo() {
  return (
    <>
      <h1>Konstruktions-Demo</h1>
      <p className="lead">
        Nur im Dev-Server sichtbar. Werkzeug wählen, dann an einem Punkt oder Schnittpunkt beginnen: ziehen oder zweimal
        tippen. Mit der Tastatur: Blatt anwählen, Pfeiltasten und Enter.
      </p>
      <Triangle task={TRIANGLE} id="sss" title="Dreieck aus a = 4 cm, b = 5 cm, c = 6 cm (SSS)" />
      <PerpendicularBisector />
      <AngleBisector />
      <FreeSheet />
      <Measure task={MEASURE_ACUTE} id="messen-spitz" title="Winkel messen: spitz" />
      <Measure task={MEASURE_REFLEX} id="messen-ueberstumpf" title="Winkel messen: überstumpf" />
      <DrawAngle task={DRAW_OBTUSE} id="zeichnen-stumpf" title="Winkel zeichnen: 130°" />
      <DrawAngle task={DRAW_REFLEX} id="zeichnen-ueberstumpf" title="Winkel zeichnen: überstumpf (300°)" />
      <Triangle task={SWS} id="sws" title="Dreieck aus b = 5 cm, c = 6 cm, α = 50° (SWS)" />
      <Triangle task={WSW} id="wsw" title="Dreieck aus c = 6 cm, α = 50°, β = 60° (WSW)" />
      <Triangle task={RIGHT} id="rechtwinklig" title="Rechtwinklig: γ = 90°, a = 4 cm, b = 3 cm" />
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
const SWS = expectKind(buildTriangleConstructionTask({ b: 5, c: 6, α: 50 }), 'construct-triangle')
const WSW = expectKind(buildTriangleConstructionTask({ c: 6, α: 50, β: 60 }), 'construct-triangle')
const RIGHT = expectKind(buildTriangleConstructionTask({ a: 4, b: 3, γ: 90 }), 'construct-triangle')
const MEASURE_ACUTE = expectKind(buildMeasureAngleTask(47, 20), 'measure-angle')
const MEASURE_REFLEX = expectKind(buildMeasureAngleTask(250, 30), 'measure-angle')
const DRAW_OBTUSE = expectKind(buildDrawAngleTask(130, 25), 'draw-angle')
const DRAW_REFLEX = expectKind(buildDrawAngleTask(300, 200), 'draw-angle')
const PERPENDICULAR = expectKind(buildPerpendicularBisectorTask(6, 20), 'perpendicular-bisector')
const BISECTOR = expectKind(buildAngleBisectorTask(70, 15), 'angle-bisector')

/** Two points of the last line, segment or ray the learner drew. */
function lastLine(state: BoardState): readonly [Pt, Pt] | null {
  const found = drawnObjects(state)
    .filter((o): o is Extract<BoardObject, { kind: 'segment' | 'line' | 'ray' }> => o.kind === 'segment' || o.kind === 'line' || o.kind === 'ray')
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

/** A triangle from SSS, SWS or WSW; the learner names the two vertices that are not given. */
function Triangle({ task, id, title }: { task: Extract<ConstructionTask, { kind: 'construct-triangle' }>; id: string; title: string }) {
  const [state, setState] = useState(() => createBoard(task.figure))
  // In the order of the model solution: after the start the next vertex, then the third.
  const names = namesToGive(task)
  const result = checkConstructedTriangle(task.given, {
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
    <Section id={id} title={title}>
      <p>{task.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} pointNames={names} label={title} />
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

/** Measuring with the set square (read only); the value to read is shown below as the check. */
function Measure({ task, id, title }: { task: Extract<ConstructionTask, { kind: 'measure-angle' }>; id: string; title: string }) {
  const [state, setState] = useState(() => createBoard(task.figure))
  return (
    <Section id={id} title={title}>
      <p>{task.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} tools={['set-square']} setSquare="read" label={title} />
      <figcaption className="area-caption">Lösung: α = {task.value}°.</figcaption>
    </Section>
  )
}

/** The last ray the learner drew from the vertex, as the end of the second leg. */
function lastLeg(state: BoardState, vertex: Pt): Pt | null {
  const ray = drawnObjects(state)
    .filter((o): o is Extract<BoardObject, { kind: 'ray' }> => o.kind === 'ray')
    .at(-1)
  if (ray && Math.hypot(ray.origin.x - vertex.x, ray.origin.y - vertex.y) < 1e-6) return polarPoint(ray.origin, 4, ray.direction)
  return null
}

/** Drawing an angle at S on SP with the set square; checked with checkDrawnAngle. */
function DrawAngle({ task, id, title }: { task: Extract<ConstructionTask, { kind: 'draw-angle' }>; id: string; title: string }) {
  const [state, setState] = useState(() => createBoard(task.figure))
  const result = checkDrawnAngle(task, lastLeg(state, task.vertex))
  const text =
    result.kind === 'correct'
      ? 'Der Winkel stimmt.'
      : result.kind === 'missing'
        ? 'Noch kein Strahl von S gezeichnet.'
        : `Nicht ok: gemessen ${String(result.measured).replace('.', ',')}°${result.mistake === 'other-scale' ? ' (andere Skala?)' : ''}.`
  return (
    <Section id={id} title={title}>
      <p>{task.instruction}</p>
      <ConstructionBoard state={state} onChange={setState} label={title} />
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
