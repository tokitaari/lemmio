import { useId, useMemo } from 'react'
import { buildConstructionStepsOf, constructionStepsFrame, constructionStepsTotal, objectEnds } from '../../cards'
import { boardNameOffset, boardNamePlaces, type BoardObject, type Sheet } from '../../construction'
import type { ConstructionTask, Pt } from '../../math'
import AngleMarkDrawing from '../shapes/AngleMarkDrawing'

/** SVG units per cm and space around the sheet, as on the construction board. */
const SCALE = 20
const MARGIN = 12
/** Spacing of the squared paper in cm. */
const GRID_STEP = 0.5

function toView(p: Pt, sheet: Sheet): { x: number; y: number } {
  return { x: p.x * SCALE + 0, y: (sheet.height - p.y) * SCALE + 0 }
}

function gridValues(max: number): number[] {
  const values: number[] = []
  for (let i = 0; i * GRID_STEP <= max + 1e-9; i++) values.push(i * GRID_STEP)
  return values
}

/** A line, ray or segment cut at the edge of the sheet, or null for the other objects. */
function lineOf(object: BoardObject, sheet: Sheet): { className: string; a: { x: number; y: number }; b: { x: number; y: number } } | null {
  if (object.kind !== 'segment' && object.kind !== 'line' && object.kind !== 'ray') return null
  const ends = objectEnds(object, sheet)
  if (!ends) return null
  return {
    className: `${object.kind === 'segment' ? 'board-segment' : 'board-line'}${object.given ? ' is-given' : ''}`,
    a: toView(ends[0], sheet),
    b: toView(ends[1], sheet),
  }
}

interface ConstructionSheetProps {
  task: ConstructionTask
  /** Start of the accessible name, e.g. "Konstruktion zum Beispiel". */
  label: string
  /**
   * The learner's own lines and circles, drawn dashed in red over the solution
   * (model solution of the practice); described at the end of the name.
   */
  attempt?: readonly BoardObject[]
  /** Text for the attempt in the accessible name, e.g. "Dein Schenkel gestrichelt in Rot". */
  attemptLabel?: string
}

/**
 * The finished construction of a task on the sheet of the construction
 * board, without animation and without controls: squared paper, the given
 * figure in the text colour, every line, ray and circle of the worked
 * solution (circles thin and cut at the edge), the angle marks, an unused
 * second intersection as a small "×" and the named points; optionally the
 * learner's own lines dashed in red (`attempt`). Used by the worked examples
 * and the model solution of the practice; the steps stand in a list next to it
 * (`ConstructionSolutionSteps`). The card widget `construction-steps` shows
 * the same frames one by one.
 */
export default function ConstructionSheet({ task, label, attempt = [], attemptLabel }: ConstructionSheetProps) {
  const model = useMemo(() => buildConstructionStepsOf(task), [task])
  const frame = constructionStepsFrame(model, constructionStepsTotal(model))
  const names = boardNamePlaces(frame.state)
  const { sheet } = model
  const view = (p: Pt) => toView(p, sheet)
  const width = sheet.width * SCALE
  const height = sheet.height * SCALE
  const clipId = `${useId()}-sheet`

  return (
    <svg
      className="construction-steps-svg construction-sheet"
      viewBox={`${-MARGIN} ${-MARGIN} ${width + 2 * MARGIN} ${height + 2 * MARGIN}`}
      role="img"
      aria-label={`${label}. Konstruktionsblatt, ${sheet.width} mal ${sheet.height} cm. ${task.instruction}${
        attempt.length > 0 && attemptLabel ? ` ${attemptLabel}.` : ''
      }`}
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
            <AngleMarkDrawing key={`${mark.id}-sector`} mark={mark} toView={view} part="sector" />
          ))}
          {frame.state.objects.map((object) => {
            if (object.kind === 'circle') {
              const c = view(object.center)
              return (
                <circle
                  key={object.id}
                  className={`board-circle${object.given ? ' is-given' : ''}`}
                  cx={c.x}
                  cy={c.y}
                  r={object.radius * SCALE}
                />
              )
            }
            const line = lineOf(object, sheet)
            return line ? <line key={object.id} className={line.className} x1={line.a.x} y1={line.a.y} x2={line.b.x} y2={line.b.y} /> : null
          })}
          {frame.marks.map((mark) => (
            <AngleMarkDrawing key={`${mark.id}-arc`} mark={mark} toView={view} part="arc" />
          ))}
          {attempt.map((object) => {
            if (object.kind === 'circle') {
              const c = view(object.center)
              return <circle key={object.id} className="board-attempt" cx={c.x} cy={c.y} r={object.radius * SCALE} />
            }
            const line = lineOf(object, sheet)
            return line ? (
              <line key={object.id} className="board-attempt" x1={line.a.x} y1={line.a.y} x2={line.b.x} y2={line.b.y} />
            ) : null
          })}
        </g>

        {frame.crosses.map((cross) => {
          const p = view(cross.at)
          return (
            <g key={cross.id} className="board-snap" transform={`translate(${p.x} ${p.y})`}>
              <line x1={-4} y1={-4} x2={4} y2={4} />
              <line x1={-4} y1={4} x2={4} y2={-4} />
            </g>
          )
        })}
        {frame.marks.map((mark) => (
          <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="label" />
        ))}
        {frame.state.objects.map((object) => {
          if (object.kind !== 'point') return null
          const p = view(object.at)
          const { dx, dy, anchor } = names.get(object.id) ?? boardNameOffset(object.at, sheet)
          return (
            <g key={object.id} className="board-point" transform={`translate(${p.x} ${p.y})`}>
              <circle r={3.5} />
              <text x={dx} y={dy} textAnchor={anchor} dominantBaseline="central">
                {object.name}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}
