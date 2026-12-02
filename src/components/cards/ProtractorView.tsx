import { useId, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import {
  aimProtractor,
  angleValue,
  buildProtractor,
  countingRow,
  describeProtractor,
  initialProtractor,
  PROTRACTOR_EDGE,
  PROTRACTOR_HINT,
  PROTRACTOR_KEYS,
  PROTRACTOR_LEG,
  PROTRACTOR_RANGE,
  PROTRACTOR_SWITCH,
  protractorAnnouncement,
  protractorCrossing,
  protractorKey,
  protractorKeyOf,
  protractorLayout,
  protractorTargetHint,
  protractorTargetReached,
  protractorValueText,
  reachesProtractorTarget,
  readingText,
  switchedAnnouncement,
  switchSide,
  type ProtractorState,
  type ProtractorWidget,
} from '../../cards'
import { polarPoint, type Pt } from '../../math'
import { clientToShape, shapeToView, shapeViewBox } from '../../shapes'
import SetSquareLens from '../construction/SetSquareLens'
import SetSquareShape from '../construction/SetSquareShape'
import AngleMarkDrawing from '../shapes/AngleMarkDrawing'

const view = (p: Pt) => shapeToView([p.x, p.y])

/** Radii of the handle in SVG units, as for the points of the coordinate plane. */
const HANDLE = { hit: 22, ring: 12, dot: 6 } as const
/** Distance of the names from their points (cm). */
const NAME_GAP = 0.55

/**
 * Reading an angle with the set square (`protractor`): the set square lies
 * on S with the zero edge on SP; Q at the end of the leg SQ is a slider
 * ("drehbarer Schenkel") that can be dragged, set by tapping the sheet, or
 * turned with the keys (see src/cards/protractor.ts). The number row that
 * starts with 0 on SP is stressed, the other one faded, in the set square
 * and in the lens below. Keyboard moves and taps are announced at once,
 * dragging when the pointer is released. Nothing is animated.
 */
export default function ProtractorView({ widget }: { widget: ProtractorWidget }) {
  const model = useMemo(() => buildProtractor(widget), [widget])
  const [state, setState] = useState<ProtractorState>(() => initialProtractor(model))
  const [announcement, setAnnouncement] = useState('')
  const [dragging, setDragging] = useState(false)
  const layout = useMemo(() => protractorLayout(state), [state])
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ pointerId: number; start: number; last: ProtractorState } | null>(null)
  const hintId = useId()

  const box = shapeViewBox(model.bounds)
  const row = countingRow(state.first)
  const α = angleValue(state)
  const target = model.target
  const reached = reachesProtractorTarget(model, state)
  const S = view(layout.S)
  const P = view(layout.P)
  const Q = view(layout.Q)
  const names: [string, Pt][] = [
    ['S', { x: 0, y: -NAME_GAP }],
    ['P', { x: layout.P.x, y: -NAME_GAP }],
    ['Q', polarPoint(layout.S, PROTRACTOR_LEG + NAME_GAP, state.q)],
  ]

  // ---- Keyboard

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    const key = protractorKeyOf(e.key)
    if (!key || e.altKey || e.ctrlKey || e.metaKey) return
    // Always handled here, so the card deck does not turn the card.
    e.preventDefault()
    const move = protractorKey(state, key)
    if (move.kind === 'moved') {
      setState(move.state)
      setAnnouncement(protractorAnnouncement(model, move.state))
    } else {
      setAnnouncement(PROTRACTOR_EDGE)
    }
  }

  // ---- Pointer

  const pointerAt = (clientX: number, clientY: number): Pt | null => {
    const svg = svgRef.current
    const p = svg ? clientToShape(box, svg.getBoundingClientRect(), clientX, clientY) : null
    return p ? { x: p[0], y: p[1] } : null
  }

  const onPointerDown = (e: PointerEvent<SVGGElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.focus()
    if (typeof el.setPointerCapture === 'function') el.setPointerCapture(e.pointerId)
    drag.current = { pointerId: e.pointerId, start: state.q, last: state }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<SVGGElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== e.pointerId) return
    const raw = pointerAt(e.clientX, e.clientY)
    if (!raw) return
    const next = aimProtractor(current.last, raw)
    if (next.q === current.last.q) return
    current.last = next
    setState(next)
  }

  // Up, cancel and lost capture all end the drag; the move is announced once, at the end.
  const onPointerUp = (e: PointerEvent<SVGGElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== e.pointerId) return
    drag.current = null
    setDragging(false)
    if (current.start !== current.last.q) setAnnouncement(protractorAnnouncement(model, current.last))
  }

  // Tapping the sheet (not the handle) turns SQ there.
  const onTap = (e: MouseEvent<SVGSVGElement>) => {
    if (e.target instanceof Element && e.target.closest('.protractor-handle')) return
    const raw = pointerAt(e.clientX, e.clientY)
    if (!raw) return
    const next = aimProtractor(state, raw)
    if (next.q === state.q) return
    setState(next)
    setAnnouncement(protractorAnnouncement(model, next))
  }

  const onSwitch = () => {
    const next = switchSide(state)
    setState(next)
    setAnnouncement(switchedAnnouncement(model, next))
  }

  const handleClass = ['plane-point', 'plane-tone-accent', 'is-movable', 'protractor-handle', dragging ? 'is-dragging' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className="widget protractor-widget">
      <svg
        ref={svgRef}
        className="protractor-svg"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        role="group"
        aria-label={`${widget.label ?? 'Winkel messen'}. ${describeProtractor(state)}`}
        onClick={onTap}
      >
        <g aria-hidden="true">
          <g className="protractor-angle">
            <AngleMarkDrawing mark={layout.mark} toView={view} part="sector" />
          </g>
          <line className="protractor-leg" x1={S.x} y1={S.y} x2={P.x} y2={P.y} />
          <line className="protractor-leg is-turning" x1={S.x} y1={S.y} x2={Q.x} y2={Q.y} />
          <SetSquareShape center={layout.S} rotation={0} mark={state.q} toView={view} highlight={row} />
          <g className="protractor-angle">
            <AngleMarkDrawing mark={layout.mark} toView={view} part="arc" />
          </g>
          <circle className="angle-figure-point" cx={P.x} cy={P.y} r={3} />
          {names.map(([name, at]) => (
            <text
              key={name}
              className="shape-text shape-text-vertex"
              x={view(at).x}
              y={view(at).y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {name}
            </text>
          ))}
          <g className="protractor-angle">
            <AngleMarkDrawing mark={layout.mark} toView={view} part="label" />
          </g>
        </g>
        <g
          className={handleClass}
          transform={`translate(${Q.x} ${Q.y})`}
          role="slider"
          tabIndex={0}
          aria-roledescription="drehbarer Schenkel"
          aria-label="Schenkel SQ"
          aria-valuenow={α}
          aria-valuemin={PROTRACTOR_RANGE[0]}
          aria-valuemax={PROTRACTOR_RANGE[1]}
          aria-valuetext={protractorValueText(state)}
          aria-describedby={hintId}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onLostPointerCapture={onPointerUp}
          onKeyDown={onKeyDown}
        >
          <circle className="plane-point-hit" r={HANDLE.hit} />
          <circle className="plane-point-ring" r={HANDLE.ring} />
          <circle className="plane-point-dot" r={HANDLE.dot} />
        </g>
      </svg>
      <SetSquareLens focus={state.q} crossings={[protractorCrossing(state)]} highlight={row} />
      <p id={hintId} hidden>
        {PROTRACTOR_KEYS}
      </p>
      <p className="line-note">{PROTRACTOR_HINT}</p>
      <p className="protractor-reading">{readingText(state)}</p>
      {target !== undefined && (
        <p className={reached ? 'line-status is-done' : 'line-status'}>
          {reached ? protractorTargetReached(target) : protractorTargetHint(target)}
        </p>
      )}
      {model.switchable && (
        <div className="practice-actions">
          <button type="button" className="btn btn-secondary" onClick={onSwitch}>
            {PROTRACTOR_SWITCH}
          </button>
        </div>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
