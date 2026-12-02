import type { Pt } from '../../math'
import { anglePaths, angleLabelString, type AngleMarkLayout } from '../../shapes'

export interface AngleMarkDrawingProps {
  mark: AngleMarkLayout
  /** cm → SVG units (y down) of the surrounding drawing. */
  toView: (p: Pt) => { x: number; y: number }
  /** Which part to draw, so that the sector can lie under the lines and the label above everything. */
  part: 'sector' | 'arc' | 'label'
  /** SVG units per cm (20 in the figures and on the board). */
  unit?: number
}

/**
 * One part of an angle mark (Winkelbogen): the lightly filled sector, the
 * arc (with a dot for a right angle) or the label ("α = 50°", "γ = ?").
 * Colour by tone: given pink, asked for and drawn in the accent colour.
 * Used by AngleFigure and the construction board.
 */
export default function AngleMarkDrawing({ mark, toView, part, unit }: AngleMarkDrawingProps) {
  const tone = `is-${mark.tone}`
  if (part === 'sector') {
    return <path className={`angle-sector ${tone}`} d={anglePaths(mark, toView, unit).sector} data-angle={mark.id} />
  }
  if (part === 'arc') {
    const dot = mark.dot ? toView(mark.dot) : null
    return (
      <g className={`angle-mark ${tone}`}>
        <path className="angle-arc" d={anglePaths(mark, toView, unit).arc} />
        {dot && <circle className="angle-dot" cx={dot.x} cy={dot.y} r={1.8} />}
      </g>
    )
  }
  if (!mark.label) return null
  const at = toView(mark.label.at)
  return (
    <text
      className={`angle-text ${tone}`}
      x={at.x}
      y={at.y}
      textAnchor="middle"
      dominantBaseline="central"
      data-label={angleLabelString(mark.label)}
    >
      {mark.label.letter && <tspan className="angle-letter">{mark.label.letter}</tspan>}
      {mark.label.text}
    </text>
  )
}
