import { SET_SQUARE } from '../../construction'
import { polarPoint, type Pt } from '../../math'

export interface SetSquareShapeProps {
  center: Pt
  /** Direction of the outer 0° in degrees (see src/construction/setSquare). */
  rotation: number
  /** Outer value of the mark, or null without a mark. */
  mark: number | null
  /** cm → SVG units (y down) of the surrounding drawing. */
  toView: (p: Pt) => { x: number; y: number }
  /** Number row to stress (the one starting with 0 on the leg); the other row is faded. Default: both alike. */
  highlight?: 'outer' | 'inner'
}

/** Extra class of a number row: stressed, faded or none. */
function rowClass(row: 'outer' | 'inner', highlight: 'outer' | 'inner' | undefined): string {
  if (!highlight) return ''
  return row === highlight ? ' is-counting' : ' is-faded'
}

const r = (v: number) => Math.round(v * 100) / 100 + 0

/**
 * The set square (Geodreieck) as an SVG group, translucent so that the lines
 * below stay visible: zero edge with cm ticks, dashed middle line, degree
 * scale with ticks every 1°, 5° and 10° and two upright number rows (outer
 * 0 → 180 counterclockwise, inner the other way round), and the mark as a
 * red line across the scale. Decorative: the board announces everything.
 */
export default function SetSquareShape({ center, rotation, mark, toView, highlight }: SetSquareShapeProps) {
  const { half, scaleRadius, outerRow, innerRow, ticks } = SET_SQUARE
  const at = (length: number, direction: number) => toView(polarPoint(center, length, direction))
  const corners = [at(half, rotation + 180), at(half, rotation), at(half, rotation + 90)]
  const c = toView(center)
  const start = at(scaleRadius, rotation)
  const end = at(scaleRadius, rotation + 180)
  const radius = r(Math.hypot(start.x - c.x, start.y - c.y))
  const degrees = Array.from({ length: 181 }, (_, d) => d)
  const centimetres = Array.from({ length: 19 }, (_, i) => (i - 9) * 0.5).filter((v) => v !== 0)
  const markAt = mark === null ? null : [at(innerRow - 0.35, rotation + mark), at(scaleRadius + 0.2, rotation + mark)]
  return (
    <g className="board-square" aria-hidden="true" data-rotation={r(rotation)}>
      <polygon className="board-square-body" points={corners.map((p) => `${r(p.x)},${r(p.y)}`).join(' ')} />
      <line className="board-square-middle" x1={r(c.x)} y1={r(c.y)} x2={r(corners[2]?.x ?? c.x)} y2={r(corners[2]?.y ?? c.y)} />
      <path className="board-square-arc" d={`M ${r(start.x)} ${r(start.y)} A ${radius} ${radius} 0 0 0 ${r(end.x)} ${r(end.y)}`} />
      {degrees.map((d) => {
        const size = d % 10 === 0 ? ticks[2] : d % 5 === 0 ? ticks[1] : ticks[0]
        const outer = at(scaleRadius, rotation + d)
        const inner = at(scaleRadius - size, rotation + d)
        return (
          <line
            key={d}
            className={`board-square-tick${d % 10 === 0 ? ' is-ten' : ''}`}
            x1={r(outer.x)}
            y1={r(outer.y)}
            x2={r(inner.x)}
            y2={r(inner.y)}
          />
        )
      })}
      {degrees
        .filter((d) => d % 10 === 0)
        .map((d) => {
          const outer = at(outerRow, rotation + d)
          const inner = at(innerRow, rotation + d)
          return (
            <g key={`n${d}`}>
              <text
                className={`board-square-number${rowClass('outer', highlight)}`}
                x={r(outer.x)}
                y={r(outer.y)}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {d}
              </text>
              <text
                className={`board-square-number is-inner${rowClass('inner', highlight)}`}
                x={r(inner.x)}
                y={r(inner.y)}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {180 - d}
              </text>
            </g>
          )
        })}
      {centimetres.map((v) => {
        const base = at(Math.abs(v), v < 0 ? rotation + 180 : rotation)
        const length = Number.isInteger(v) ? 0.3 : 0.15
        const tip = toView(polarPoint(polarPoint(center, Math.abs(v), v < 0 ? rotation + 180 : rotation), length, rotation + 90))
        return <line key={`cm${v}`} className="board-square-tick" x1={r(base.x)} y1={r(base.y)} x2={r(tip.x)} y2={r(tip.y)} />
      })}
      <circle className="board-square-center" cx={r(c.x)} cy={r(c.y)} r={2.2} />
      {markAt?.[0] && markAt[1] && (
        <line className="board-square-mark" x1={r(markAt[0].x)} y1={r(markAt[0].y)} x2={r(markAt[1].x)} y2={r(markAt[1].y)} />
      )}
    </g>
  )
}
