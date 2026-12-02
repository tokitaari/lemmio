import { LENS_SPAN, legLabel, lensTicks, type Crossing } from '../../construction'

export interface SetSquareLensProps {
  /** Outer value of the mark; the lens shows LENS_SPAN degrees to either side. */
  focus: number
  /** Lines that cross the scale; those within the lens are drawn with their names. */
  crossings: readonly Crossing[]
  /** Number row to stress, as in SetSquareShape. */
  highlight?: 'outer' | 'inner'
}

const WIDTH = 300
const HEIGHT = 74
const MIDDLE = WIDTH / 2
/** SVG units per degree. */
const PER_DEGREE = 7
const TICK = { 1: 8, 5: 13, 10: 20 } as const

/** Extra class of a number row: stressed, faded or none (as in SetSquareShape). */
function rowClass(row: 'outer' | 'inner', highlight: 'outer' | 'inner' | undefined): string {
  if (!highlight) return ''
  return row === highlight ? ' is-counting' : ' is-faded'
}

/**
 * Magnifying lens (Lupe) below the board while the set square lies: the
 * scale around the mark, straightened, as seen with the zero edge at the
 * bottom (outer values grow to the left). Ticks every degree, both number
 * rows, crossing lines with their names and the mark as a red line in the
 * middle. Decorative: the board announces both readings.
 */
export default function SetSquareLens({ focus, crossings, highlight }: SetSquareLensProps) {
  const x = (value: number) => Math.round((MIDDLE - (value - focus) * PER_DEGREE) * 100) / 100
  const visible = crossings.filter((c) => Math.abs(c.outer - focus) <= LENS_SPAN)
  return (
    <svg className="board-lens" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true" data-focus={Math.round(focus * 10) / 10}>
      <rect className="board-lens-frame" x={0.5} y={0.5} width={WIDTH - 1} height={HEIGHT - 1} rx={6} />
      {lensTicks(focus).map((tick) => (
        <g key={tick.value}>
          <line className="board-lens-tick" x1={x(tick.value)} y1={3} x2={x(tick.value)} y2={3 + TICK[tick.size]} />
          {tick.size === 10 && (
            <>
              <text
                className={`board-lens-number${rowClass('outer', highlight)}`}
                x={x(tick.value)}
                y={36}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {tick.value}
              </text>
              <text
                className={`board-lens-number is-inner${rowClass('inner', highlight)}`}
                x={x(tick.value)}
                y={56}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {180 - tick.value}
              </text>
            </>
          )}
        </g>
      ))}
      {visible.map((c) => (
        <g key={`${c.leg.direction}`}>
          <line className="board-lens-leg" x1={x(c.outer)} y1={0} x2={x(c.outer)} y2={HEIGHT} />
          <text className="board-lens-name" x={x(c.outer) + 4} y={HEIGHT - 6}>
            {legLabel(c.leg)}
          </text>
        </g>
      ))}
      <line className="board-lens-mark" x1={MIDDLE} y1={0} x2={MIDDLE} y2={HEIGHT} />
      <text className={`board-lens-row${rowClass('outer', highlight)}`} x={6} y={36} dominantBaseline="central">
        außen
      </text>
      <text className={`board-lens-row${rowClass('inner', highlight)}`} x={6} y={56} dominantBaseline="central">
        innen
      </text>
    </svg>
  )
}
