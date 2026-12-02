import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  ANGLE_SUM_EDGE,
  ANGLE_SUM_HINT,
  ANGLE_SUM_KEYS,
  ANGLE_SUM_MIN,
  ANGLE_SUM_NAMES,
  angleSumAnnouncement,
  angleSumKey,
  angleSumLayout,
  angleSumTargetHint,
  angleSumTargetReached,
  angleSumValueText,
  buildAngleSum,
  describeAngleSum,
  moveApex,
  reachesTarget,
  sameAngles,
  snapApex,
  triangleKindText,
  type AngleSumAngles,
  type AngleSumWidget,
} from '../../cards'
import type { Pt, TriangleAngleName } from '../../math'
import { clientToShape, PX_PER_UNIT, shapeToView, shapeViewBox } from '../../shapes'
import AngleMarkDrawing from '../shapes/AngleMarkDrawing'

const view = (p: Pt) => shapeToView([p.x, p.y])

/** Colour class of each angle (CSS `.angle-sum-mark.is-alpha` …), the same in the arcs and in the sum line. */
const SLUG: Record<TriangleAngleName, string> = { α: 'alpha', β: 'beta', γ: 'gamma' }

/** Radii of the handle in SVG units, as for the points of the coordinate plane. */
const HANDLE = { hit: 22, ring: 12, dot: 6 } as const

/**
 * The angle sum of a triangle (`angle-sum`): A and B are fixed, C is a
 * slider ("verschiebbarer Punkt") that can be dragged or moved with the
 * arrow keys and snaps so that α and β are whole degrees (see
 * src/cards/angleSum.ts). The arcs carry only the names, each angle in its
 * own colour; the values stand in the sum line below, which always ends
 * with 180°. Keyboard moves are announced at once, pointer moves when the
 * pointer is released. Nothing is animated.
 */
export default function AngleSumView({ widget }: { widget: AngleSumWidget }) {
  const model = useMemo(() => buildAngleSum(widget), [widget])
  const [angles, setAngles] = useState<AngleSumAngles>(model.start)
  const [announcement, setAnnouncement] = useState('')
  const [dragging, setDragging] = useState(false)
  const layout = useMemo(() => angleSumLayout(model, angles), [model, angles])
  const svgRef = useRef<SVGSVGElement>(null)
  const drag = useRef<{ pointerId: number; start: AngleSumAngles; last: AngleSumAngles } | null>(null)
  const hintId = useId()

  const box = shapeViewBox(model.bounds)
  const target = model.target
  const reached = reachesTarget(model, angles)
  const C = view(layout.C)
  const corners = [model.A, model.B, layout.C]

  // ---- Keyboard

  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    const key = angleSumKey(e.key)
    if (!key || e.altKey || e.ctrlKey || e.metaKey) return
    // Always handled here, so the card deck does not turn the card.
    e.preventDefault()
    const move = moveApex(model, angles, key)
    if (move.kind === 'moved') {
      setAngles(move.angles)
      setAnnouncement(angleSumAnnouncement(model, move.angles))
    } else {
      setAnnouncement(ANGLE_SUM_EDGE)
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
    drag.current = { pointerId: e.pointerId, start: angles, last: angles }
    setDragging(true)
  }

  const onPointerMove = (e: PointerEvent<SVGGElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== e.pointerId) return
    const raw = pointerAt(e.clientX, e.clientY)
    if (!raw) return
    const next = snapApex(model, raw, current.last)
    if (sameAngles(next, current.last)) return
    current.last = next
    setAngles(next)
  }

  // Up, cancel and lost capture all end the drag; the move is announced once, at the end.
  const onPointerUp = (e: PointerEvent<SVGGElement>) => {
    const current = drag.current
    if (!current || current.pointerId !== e.pointerId) return
    drag.current = null
    setDragging(false)
    if (!sameAngles(current.start, current.last)) setAnnouncement(angleSumAnnouncement(model, current.last))
  }

  const handleClass = ['plane-point', 'plane-tone-accent', 'is-movable', 'angle-sum-handle', dragging ? 'is-dragging' : '']
    .filter(Boolean)
    .join(' ')

  return (
    <div className="widget angle-sum-widget">
      <svg
        ref={svgRef}
        className="shape-svg angle-sum-svg"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        style={{ maxWidth: `${Math.round(box.width * PX_PER_UNIT)}px` }}
        role="group"
        aria-label={`${widget.label ?? 'Dreieck mit ziehbarer Ecke C'}. ${describeAngleSum(model)}`}
      >
        <g aria-hidden="true">
          <polygon className="angle-sum-shape" points={corners.map((p) => `${view(p).x},${view(p).y}`).join(' ')} />
          {layout.marks.map((mark) => (
            <g key={mark.id} className={`angle-sum-mark is-${SLUG[mark.id as TriangleAngleName]}`}>
              <AngleMarkDrawing mark={mark} toView={view} part="sector" />
              <AngleMarkDrawing mark={mark} toView={view} part="arc" />
            </g>
          ))}
          {[model.A, model.B].map((p, i) => (
            <circle key={i} className="angle-figure-point" cx={view(p).x} cy={view(p).y} r={3} />
          ))}
          {layout.names.map((name, i) => (
            <text
              key={i}
              className="shape-text shape-text-vertex"
              x={view(name.at).x}
              y={view(name.at).y}
              textAnchor="middle"
              dominantBaseline="central"
            >
              {['A', 'B', 'C'][i]}
            </text>
          ))}
          {layout.marks.map((mark) => (
            <g key={`label-${mark.id}`} className={`angle-sum-mark is-${SLUG[mark.id as TriangleAngleName]}`}>
              <AngleMarkDrawing mark={mark} toView={view} part="label" />
            </g>
          ))}
        </g>
        <g
          className={handleClass}
          transform={`translate(${C.x} ${C.y})`}
          role="slider"
          tabIndex={0}
          aria-roledescription="verschiebbarer Punkt"
          aria-label="Punkt C"
          aria-valuenow={angles.γ}
          aria-valuemin={ANGLE_SUM_MIN}
          aria-valuemax={180 - 2 * ANGLE_SUM_MIN}
          aria-valuetext={angleSumValueText(angles)}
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
      <p id={hintId} hidden>
        {ANGLE_SUM_KEYS}
      </p>
      <p className="line-note">{ANGLE_SUM_HINT}</p>
      <p className="angle-sum-line">
        {ANGLE_SUM_NAMES.map((name, i) => (
          <span key={name}>
            {i > 0 && ' + '}
            <span className={`angle-sum-name is-${SLUG[name]}`}>{name}</span>
          </span>
        ))}
        {' = '}
        {ANGLE_SUM_NAMES.map((name, i) => (
          <span key={name}>
            {i > 0 && ' + '}
            <span className={`angle-sum-value is-${SLUG[name]}`}>{angles[name]}°</span>
          </span>
        ))}
        {' = 180°'}
      </p>
      <p className="angle-sum-kind">{triangleKindText(angles)}</p>
      {target && (
        <p className={reached ? 'line-status is-done' : 'line-status'}>
          {reached ? angleSumTargetReached(target) : angleSumTargetHint(target)}
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}
