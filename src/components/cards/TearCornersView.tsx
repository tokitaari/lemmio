import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ANGLE_SUM_NAMES,
  buildTearCorners,
  describeTearCorners,
  describeTearFrame,
  straightRadius,
  TEAR_STEPS,
  tearFrame,
  type TearCornersWidget,
} from '../../cards'
import type { Pt, TriangleAngleName } from '../../math'
import { animate, DURATION, EASING, ENTER, useSequencePlayer } from '../../motion'
import { arcPolyline, PX_PER_UNIT, shapeToView, shapeViewBox, svgPoints } from '../../shapes'
import { pieceKeyframes } from './pieceMotion'

/** Pause between two steps while playing; longer than a move, so each one settles. */
const STEP_PAUSE = 1400

/** Delay between pieces that move together (α, then β). */
const STAGGER = 150

/** Colour class of each angle, as in `angle-sum` (CSS `.tear-piece.is-alpha` …). */
const SLUG: Record<TriangleAngleName, string> = { α: 'alpha', β: 'beta', γ: 'gamma' }

const view = (p: Pt) => shapeToView([p.x, p.y])

/** Where the name D stands below the point, and g above the right end of the line (cm). */
const D_NAME = { dx: 0, dy: -0.5 } as const
const G_NAME = { dx: -0.3, dy: 0.35 } as const

/**
 * The corners of a triangle torn off and laid at a line (`tear-corners`,
 * see src/cards/tearCorners.ts). "Nächster Schritt" shows the next step:
 * the pieces glide or turn from their old place to the new one, the line g
 * and at the end the half circle of the straight angle fade in.
 * "Abspielen" runs through all steps. With reduced motion there is no
 * playback: the second button shows the last step at once, and nothing
 * moves. Each step is announced in a live region.
 */
export default function TearCornersView({ widget }: { widget: TearCornersWidget }) {
  const model = useMemo(() => buildTearCorners(widget), [widget])
  const total = TEAR_STEPS
  const [index, setIndex] = useState(0)
  const { play, stop, playing, reducedMotion } = useSequencePlayer()
  const pieceRefs = useRef(new Map<string, SVGGElement>())
  const lineRef = useRef<SVGGElement>(null)
  const straightRef = useRef<SVGPolylineElement>(null)
  const sumRef = useRef<HTMLParagraphElement>(null)
  const previous = useRef(0)

  // Animate only a single step forward, never the first render, a jump or "Von vorn".
  useEffect(() => {
    const before = previous.current
    previous.current = index
    if (index !== before + 1) return
    const current = tearFrame(model, index)
    for (const piece of current.pieces) {
      if (!piece.enter) continue
      void animate(pieceRefs.current.get(piece.id), pieceKeyframes(piece.enter), {
        duration: DURATION.move,
        easing: EASING.inOut,
        delay: (piece.order ?? 0) * STAGGER,
        reducedMotion,
      })
    }
    if (current.lineAppears) void animate(lineRef.current, ENTER.fade, { duration: DURATION.medium, reducedMotion })
    if (current.straight) {
      void animate(straightRef.current, ENTER.fade, { duration: DURATION.medium, delay: DURATION.move, reducedMotion })
      void animate(sumRef.current, ENTER.fromBelow, { duration: DURATION.medium, delay: DURATION.move, reducedMotion })
    }
  }, [model, index, reducedMotion])

  const frame = tearFrame(model, index)
  const box = shapeViewBox(model.bounds)
  const all = index === total
  const name = widget.label ?? 'Ecken abreißen'
  const triangle = svgPoints([model.A, model.B, model.C].map((p) => [p.x, p.y] as const))
  const lineStart = shapeToView(model.line[0])
  const lineEnd = shapeToView(model.line[1])
  const D = view(model.D)
  const dName = view({ x: model.D.x + D_NAME.dx, y: model.D.y + D_NAME.dy })
  const gName = shapeToView([model.line[1][0] + G_NAME.dx, model.line[1][1] + G_NAME.dy])
  const straight = arcPolyline(model.D, straightRadius(model), 0, 180)
    .map((p) => {
      const v = view(p)
      return `${Math.round(v.x * 100) / 100},${Math.round(v.y * 100) / 100}`
    })
    .join(' ')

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
        pause: STEP_PAUSE,
      })),
    )
  }

  const playLabel = playing ? 'Anhalten' : reducedMotion ? 'Alle zeigen' : 'Abspielen'
  const nothingToPlay = reducedMotion && all

  return (
    <div className="widget shape-widget tear-corners">
      <svg
        className="shape-svg tear-svg"
        viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
        style={{ maxWidth: `${Math.round(box.width * PX_PER_UNIT)}px` }}
        role="img"
        aria-label={`${name}. ${describeTearCorners(model)}. ${frame.caption}`}
      >
        <polygon className={frame.torn ? 'tear-triangle is-torn' : 'tear-triangle'} points={triangle} />
        {frame.line && (
          <g ref={lineRef} className="tear-line">
            <line x1={lineStart.x} y1={lineStart.y} x2={lineEnd.x} y2={lineEnd.y} />
            <circle cx={D.x} cy={D.y} r={3} />
            <text className="shape-text shape-text-vertex" x={dName.x} y={dName.y} textAnchor="middle" dominantBaseline="central">
              D
            </text>
            <text className="shape-text tear-line-name" x={gName.x} y={gName.y} textAnchor="middle" dominantBaseline="central">
              g
            </text>
          </g>
        )}
        {frame.straight && <polyline ref={straightRef} className="tear-straight" points={straight} />}
        {frame.pieces.map((piece) => {
          const label = shapeToView(piece.label)
          return (
            <g
              key={piece.id}
              ref={(el) => {
                if (el) pieceRefs.current.set(piece.id, el)
                else pieceRefs.current.delete(piece.id)
              }}
              className={`tear-piece is-${SLUG[piece.id]}`}
              data-piece={piece.id}
            >
              <polygon points={svgPoints(piece.points)} />
              <text className="shape-text tear-piece-name" x={label.x} y={label.y} textAnchor="middle" dominantBaseline="central">
                {piece.id}
              </text>
            </g>
          )
        })}
        {model.names.map((box, i) => {
          const at = view(box.at)
          return (
            <text key={i} className="shape-text shape-text-vertex" x={at.x} y={at.y} textAnchor="middle" dominantBaseline="central">
              {['A', 'B', 'C'][i]}
            </text>
          )
        })}
      </svg>
      <p className="decompose-caption">{frame.caption}</p>
      {frame.straight && (
        <p ref={sumRef} className="angle-sum-line">
          {ANGLE_SUM_NAMES.map((n, i) => (
            <span key={n}>
              {i > 0 && ' + '}
              <span className={`angle-sum-name is-${SLUG[n]}`}>{n}</span>
            </span>
          ))}
          {' = '}
          {ANGLE_SUM_NAMES.map((n, i) => (
            <span key={n}>
              {i > 0 && ' + '}
              <span className={`angle-sum-value is-${SLUG[n]}`}>{model.angles[n]}°</span>
            </span>
          ))}
          {' = 180°'}
        </p>
      )}
      <p className="visually-hidden" aria-live="polite">
        {index === 0 ? '' : describeTearFrame(model, index)}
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
