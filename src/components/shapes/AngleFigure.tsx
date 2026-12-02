import { useMemo } from 'react'
import type { ConstructionFigure, Pt } from '../../math'
import { layoutAngleFigure, PX_PER_UNIT, shapeToView, shapeViewBox, type ShapeBounds } from '../../shapes'
import AngleMarkDrawing from './AngleMarkDrawing'

export interface AngleFigureProps {
  figure: ConstructionFigure
  /** Accessible name in front of the description, e.g. "Figur zur Aufgabe". */
  label?: string
  /** Fixed frame in cm instead of the figure's own bounds. */
  bounds?: ShapeBounds
}

const view = (p: Pt) => shapeToView([p.x, p.y])

/**
 * Static figure of the angle topic (`ConstructionFigure` of the math core):
 * segments, named points, angle marks (Winkelbögen) with "α = 50°" or
 * "γ = ?", right angles as an arc with a dot, and equal-length ticks. Drawn
 * in the scale of ShapeFigure (1 cm = 25 px at full size); the calculation
 * figures are true to their angles, not to given lengths.
 */
export default function AngleFigure({ figure, label, bounds }: AngleFigureProps) {
  const layout = useMemo(() => layoutAngleFigure(figure), [figure])
  const box = shapeViewBox(bounds ?? layout.bounds)
  const name = label ? `${label}. ${layout.description}` : layout.description
  return (
    <svg
      className="shape-svg angle-figure"
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      style={{ maxWidth: `${Math.round(box.width * PX_PER_UNIT)}px` }}
      role="img"
      aria-label={name}
    >
      <g aria-hidden="true">
        {layout.marks.map((mark) => (
          <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="sector" />
        ))}
        {layout.segments.map(([p, q], i) => {
          const a = view(p)
          const b = view(q)
          return <line key={i} className="angle-figure-segment" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        })}
        {layout.ticks.map(([p, q], i) => {
          const a = view(p)
          const b = view(q)
          return <line key={`tick-${i}`} className="angle-tick" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
        })}
        {layout.marks.map((mark) => (
          <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="arc" />
        ))}
        {layout.points.map((point) =>
          point.label ? (
            <g key={point.name}>
              <circle className="angle-figure-point" cx={view(point.at).x} cy={view(point.at).y} r={2.5} />
              <text
                className="shape-text shape-text-vertex"
                x={view(point.label.at).x}
                y={view(point.label.at).y}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {point.name}
              </text>
            </g>
          ) : null,
        )}
        {layout.marks.map((mark) => (
          <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="label" />
        ))}
      </g>
    </svg>
  )
}
