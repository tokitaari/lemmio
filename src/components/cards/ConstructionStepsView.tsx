import { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  buildConstructionSteps,
  constructionStepsFrame,
  constructionStepsTotal,
  describeConstructionSheet,
  describeConstructionStep,
  objectEnds,
  type ConstructionStepsWidget,
  type StepsFrame,
} from '../../cards'
import { boardNameOffset, boardNamePlaces, type BoardObject, type Sheet } from '../../construction'
import { distanceBetween, type Pt } from '../../math'
import { animate, DURATION, EASING, ENTER, useSequencePlayer } from '../../motion'
import SetSquareShape from '../construction/SetSquareShape'
import AngleMarkDrawing from '../shapes/AngleMarkDrawing'

/** SVG units per cm and space around the sheet, as on the construction board. */
const SCALE = 20
const MARGIN = 12
/** Spacing of the squared paper in cm. */
const GRID_STEP = 0.5

/** Durations of drawing (ms): a line as if drawn with the ruler, a circle with the compass, an angle arc. */
const DRAW = { line: DURATION.move, circle: 1000, arc: 500 } as const
/** Pause after a step while playing, at least; longer steps get their drawing time plus a rest. */
const STEP_PAUSE = 1800
const STEP_REST = 800
const RAD = Math.PI / 180

function toView(p: Pt, sheet: Sheet): { x: number; y: number } {
  return { x: p.x * SCALE + 0, y: (sheet.height - p.y) * SCALE + 0 }
}

function gridValues(max: number): number[] {
  const values: number[] = []
  for (let i = 0; i * GRID_STEP <= max + 1e-9; i++) values.push(i * GRID_STEP)
  return values
}

const round = (v: number) => Math.round(v * 100) / 100 + 0

/** A full circle as a path that starts on the right and runs counterclockwise (on paper), so it can be drawn like with a compass. */
function circlePath(center: Pt, radius: number, sheet: Sheet): string {
  const c = toView(center, sheet)
  const r = round(radius * SCALE)
  return `M ${round(c.x + r)} ${round(c.y)} A ${r} ${r} 0 1 0 ${round(c.x - r)} ${round(c.y)} A ${r} ${r} 0 1 0 ${round(c.x + r)} ${round(c.y)}`
}

/** Keyframes that draw a stroke of `length` SVG units from its start; the last one looks like the resting line. */
function drawKeyframes(length: number): Keyframe[] {
  const dash = `${round(length)} ${round(length)}`
  return [
    { strokeDasharray: dash, strokeDashoffset: round(length) },
    { strokeDasharray: dash, strokeDashoffset: 0 },
  ]
}

interface Drawing {
  /** Key of the element in the refs. */
  key: string
  kind: 'stroke' | 'arc' | 'fade'
  length: number
  delay: number
  duration: number
}

/**
 * When each part of a step is drawn: the set square and the radius first,
 * then the new lines, circles and arcs one after another, then the new
 * points and crosses. Returns the parts and the length of the whole step.
 */
function drawingPlan(frame: StepsFrame): { parts: Drawing[]; duration: number } {
  const parts: Drawing[] = []
  let t = 0
  if (frame.square) {
    parts.push({ key: 'square', kind: 'fade', length: 0, delay: 0, duration: DURATION.medium })
    t += DURATION.medium
  }
  for (const hint of frame.radii) {
    parts.push({ key: hint.id, kind: 'fade', length: 0, delay: 0, duration: DURATION.medium })
    parts.push({ key: `${hint.id}-text`, kind: 'fade', length: 0, delay: 0, duration: DURATION.medium })
  }
  const later: string[] = []
  for (const id of frame.fresh) {
    const object = frame.state.objects.find((o) => o.id === id)
    if (!object) {
      later.push(id)
      continue
    }
    switch (object.kind) {
      case 'segment':
      case 'line':
      case 'ray': {
        const ends = objectEnds(object, frame.state.sheet)
        if (!ends) break
        parts.push({ key: id, kind: 'stroke', length: distanceBetween(ends[0], ends[1]) * SCALE, delay: t, duration: DRAW.line })
        t += DRAW.line
        break
      }
      case 'circle':
        parts.push({ key: id, kind: 'stroke', length: 2 * Math.PI * object.radius * SCALE, delay: t, duration: DRAW.circle })
        t += DRAW.circle
        break
      case 'angle': {
        const mark = frame.marks.find((m) => m.id === id)
        const length = mark ? mark.radius * mark.sweep * RAD * SCALE : 0
        parts.push({ key: `${id}-arc`, kind: 'arc', length, delay: t, duration: DRAW.arc })
        parts.push({ key: `${id}-sector`, kind: 'fade', length: 0, delay: t, duration: DRAW.arc })
        parts.push({ key: `${id}-label`, kind: 'fade', length: 0, delay: t + DRAW.arc, duration: DURATION.medium })
        t += DRAW.arc
        break
      }
      case 'point':
        later.push(id)
        break
      default:
        break
    }
  }
  for (const id of later) parts.push({ key: id, kind: 'fade', length: 0, delay: t, duration: DURATION.medium })
  return { parts, duration: t + DURATION.medium }
}

/**
 * A worked construction step by step (`construction-steps`, see
 * src/cards/constructionSteps.ts) on the sheet of the construction board:
 * squared paper, given objects in the text colour, drawn lines in the
 * accent colour, circles thin and cut at the edge. "Nächster Schritt"
 * draws the next step: lines grow as if drawn with the ruler, circles are
 * drawn counterclockwise with their radius shown, the set square lies at an
 * angle being drawn, new points fade in at the end. The steps stand in a
 * list below; the current one is stressed. "Abspielen" runs through all
 * steps. With reduced motion there is no playback (the second button shows
 * the last step at once) and nothing moves. Each step is announced in a
 * live region.
 */
export default function ConstructionStepsView({ widget }: { widget: ConstructionStepsWidget }) {
  const model = useMemo(() => buildConstructionSteps(widget), [widget])
  const total = constructionStepsTotal(model)
  const [index, setIndex] = useState(0)
  const { play, stop, playing, reducedMotion } = useSequencePlayer()
  const refs = useRef(new Map<string, SVGElement>())
  const itemRefs = useRef(new Map<number, HTMLLIElement>())
  const previous = useRef(0)
  const clipId = `${useId()}-sheet`

  // Animate only a single step forward, never the first render, a jump or "Von vorn".
  useEffect(() => {
    const before = previous.current
    previous.current = index
    if (index !== before + 1) return
    const frame = constructionStepsFrame(model, index)
    for (const part of drawingPlan(frame).parts) {
      const el = refs.current.get(part.key)
      if (part.kind === 'fade') {
        void animate(el, ENTER.fade, { duration: part.duration, delay: part.delay, reducedMotion })
      } else {
        const target = part.kind === 'arc' ? el?.querySelector('.angle-arc') : el
        void animate(target, drawKeyframes(part.length), {
          duration: part.duration,
          delay: part.delay,
          easing: EASING.inOut,
          reducedMotion,
        })
      }
    }
    void animate(itemRefs.current.get(index), ENTER.fromBelow, { duration: DURATION.medium, reducedMotion })
  }, [model, index, reducedMotion])

  const frame = constructionStepsFrame(model, index)
  const names = boardNamePlaces(frame.state)
  const { sheet, task } = model
  const view = (p: Pt) => toView(p, sheet)
  const width = sheet.width * SCALE
  const height = sheet.height * SCALE
  const fresh = new Set(frame.fresh)
  const all = index === total
  const name = widget.label ?? 'Konstruktion'
  const steps = task.steps.slice(0, index)

  const onStep = () => {
    stop()
    setIndex(all ? 0 : index + 1)
  }

  const onPlay = () => {
    if (playing) {
      stop()
      return
    }
    // Reduced motion: no playback over time, just the final state.
    if (reducedMotion) {
      setIndex(total)
      return
    }
    const start = all ? 0 : index
    if (all) setIndex(0)
    void play(
      Array.from({ length: total - start }, (_, i) => ({
        run: () => setIndex(start + i + 1),
        pause: Math.max(STEP_PAUSE, drawingPlan(constructionStepsFrame(model, start + i + 1)).duration + STEP_REST),
      })),
    )
  }

  const playLabel = playing ? 'Anhalten' : reducedMotion ? 'Alle zeigen' : 'Abspielen'
  const nothingToPlay = reducedMotion && all
  const newClass = (id: string) => (fresh.has(id) ? ' is-new' : '')
  const caption = index === 0 ? task.instruction : `Schritt ${index} von ${total}: ${frame.caption}`

  return (
    <div className="widget construction-steps">
      <svg
        className="construction-steps-svg"
        viewBox={`${-MARGIN} ${-MARGIN} ${width + 2 * MARGIN} ${height + 2 * MARGIN}`}
        role="img"
        aria-label={`${name}. ${describeConstructionSheet(model)}. ${caption}`}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={width} height={height} />
          </clipPath>
        </defs>
        <g aria-hidden="true">
          <rect className="board-sheet" x={0} y={0} width={width} height={height} />
          <g className="board-grid">
            {gridValues(sheet.width).map((x) => (
              <line key={`x${x}`} x1={x * SCALE} y1={0} x2={x * SCALE} y2={height} />
            ))}
            {gridValues(sheet.height).map((y) => (
              <line key={`y${y}`} x1={0} y1={y * SCALE} x2={width} y2={y * SCALE} />
            ))}
          </g>

          <g clipPath={`url(#${clipId})`}>
            {frame.marks.map((mark) => (
              <g
                key={mark.id}
                ref={(el) => {
                  if (el) refs.current.set(`${mark.id}-sector`, el)
                  else refs.current.delete(`${mark.id}-sector`)
                }}
              >
                <AngleMarkDrawing mark={mark} toView={view} part="sector" />
              </g>
            ))}
            {frame.state.objects.map((object) => {
              const shape = objectShape(object, sheet)
              if (!shape) return null
              const className = `${shape.className}${object.given ? ' is-given' : ''}${newClass(object.id)}`
              return shape.kind === 'path' ? (
                <path
                  key={object.id}
                  ref={(el) => {
                    if (el) refs.current.set(object.id, el)
                    else refs.current.delete(object.id)
                  }}
                  className={className}
                  d={shape.d}
                />
              ) : (
                <line
                  key={object.id}
                  ref={(el) => {
                    if (el) refs.current.set(object.id, el)
                    else refs.current.delete(object.id)
                  }}
                  className={className}
                  x1={shape.a.x}
                  y1={shape.a.y}
                  x2={shape.b.x}
                  y2={shape.b.y}
                />
              )
            })}
            {frame.marks.map((mark) => (
              <g
                key={mark.id}
                ref={(el) => {
                  if (el) refs.current.set(`${mark.id}-arc`, el)
                  else refs.current.delete(`${mark.id}-arc`)
                }}
              >
                <AngleMarkDrawing mark={mark} toView={view} part="arc" />
              </g>
            ))}
            {frame.radii.map((hint) => {
              const c = view(hint.center)
              const e = view(hint.end)
              return (
                <line
                  key={hint.id}
                  ref={(el) => {
                    if (el) refs.current.set(hint.id, el)
                    else refs.current.delete(hint.id)
                  }}
                  className="construction-steps-radius"
                  x1={c.x}
                  y1={c.y}
                  x2={e.x}
                  y2={e.y}
                />
              )
            })}
            {frame.square && (
              <g
                ref={(el) => {
                  if (el) refs.current.set('square', el)
                  else refs.current.delete('square')
                }}
              >
                <SetSquareShape center={frame.square.center} rotation={frame.square.rotation} mark={frame.square.mark} toView={view} />
              </g>
            )}
          </g>

          {frame.crosses.map((cross) => {
            const p = view(cross.at)
            return (
              <g
                key={cross.id}
                ref={(el) => {
                  if (el) refs.current.set(cross.id, el)
                  else refs.current.delete(cross.id)
                }}
                className="board-snap"
                transform={`translate(${p.x} ${p.y})`}
              >
                <line x1={-4} y1={-4} x2={4} y2={4} />
                <line x1={-4} y1={4} x2={4} y2={-4} />
              </g>
            )
          })}
          {frame.marks.map((mark) => (
            <g
              key={mark.id}
              ref={(el) => {
                if (el) refs.current.set(`${mark.id}-label`, el)
                else refs.current.delete(`${mark.id}-label`)
              }}
            >
              <AngleMarkDrawing mark={mark} toView={view} part="label" />
            </g>
          ))}
          {frame.radii.map((hint) => {
            const at = view(hint.label)
            return (
              <text
                key={`${hint.id}-text`}
                ref={(el) => {
                  if (el) refs.current.set(`${hint.id}-text`, el)
                  else refs.current.delete(`${hint.id}-text`)
                }}
                className="construction-steps-radius-text"
                x={at.x}
                y={at.y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {hint.text}
              </text>
            )
          })}
          {frame.state.objects.map((object) => {
            if (object.kind !== 'point') return null
            const p = view(object.at)
            const { dx, dy, anchor } = names.get(object.id) ?? boardNameOffset(object.at, sheet)
            return (
              <g
                key={object.id}
                ref={(el) => {
                  if (el) refs.current.set(object.id, el)
                  else refs.current.delete(object.id)
                }}
                className={`board-point${newClass(object.id)}`}
                transform={`translate(${p.x} ${p.y})`}
              >
                <circle r={3.5} />
                <text x={dx} y={dy} textAnchor={anchor} dominantBaseline="central">
                  {object.name}
                </text>
              </g>
            )
          })}
        </g>
      </svg>
      <p className="construction-steps-task">{task.instruction}</p>
      {steps.length > 0 && (
        <ol className="construction-steps-list" aria-label="Konstruktion">
          {steps.map((step, i) => (
            <li
              key={i}
              ref={(el) => {
                if (el) itemRefs.current.set(i + 1, el)
                else itemRefs.current.delete(i + 1)
              }}
              className={i + 1 === index ? 'is-current' : undefined}
              aria-current={i + 1 === index ? 'step' : undefined}
            >
              {step.text}
              {step.note && <span className="construction-steps-note">{step.note}</span>}
            </li>
          ))}
        </ol>
      )}
      <p className="visually-hidden" aria-live="polite">
        {describeConstructionStep(model, index)}
      </p>
      <div className="practice-actions">
        <button type="button" className="btn btn-secondary" onClick={onStep}>
          {all ? 'Von vorn' : 'Nächster Schritt'}
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          aria-disabled={nothingToPlay || undefined}
          onClick={nothingToPlay ? undefined : onPlay}
        >
          {playLabel}
        </button>
        <span className="term-steps-count">
          {index} von {total} Schritten
        </span>
      </div>
    </div>
  )
}

type ObjectDrawing =
  | { kind: 'line'; className: string; a: { x: number; y: number }; b: { x: number; y: number } }
  | { kind: 'path'; className: string; d: string }

/** How a curve of the board is drawn: lines and rays cut at the edge of the sheet, circles as paths; null for the rest. */
function objectShape(object: BoardObject, sheet: Sheet): ObjectDrawing | null {
  switch (object.kind) {
    case 'segment':
    case 'line':
    case 'ray': {
      const ends = objectEnds(object, sheet)
      if (!ends) return null
      return {
        kind: 'line',
        className: object.kind === 'segment' ? 'board-segment' : 'board-line',
        a: toView(ends[0], sheet),
        b: toView(ends[1], sheet),
      }
    }
    case 'circle':
      return { kind: 'path', className: 'board-circle', d: circlePath(object.center, object.radius, sheet) }
    default:
      return null
  }
}
