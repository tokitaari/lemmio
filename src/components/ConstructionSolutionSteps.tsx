import type { ConstructionTask } from '../math'
import Tex from './Tex'

/**
 * Worked solution of a task about angles or a construction: one line per
 * step with its explanation; the last line is the result. A calculation or a
 * reading shows its chain typeset (e.g. `γ = 180° − α − β = … = 70°`), a
 * construction step its instruction ("Zeichne um A einen Kreis …"). Used for
 * the worked examples and later for the model solution in the practice area.
 */
export default function ConstructionSolutionSteps({ task }: { task: ConstructionTask }) {
  const last = task.steps.length - 1
  return (
    <ol className="solution" aria-label="Lösungsweg">
      {task.steps.map((step, i) => (
        <li key={i} className={i === last ? 'solution-step solution-result' : 'solution-step'}>
          <span className="solution-rel" aria-hidden="true" />
          <span className="solution-expr">{step.latex ? <Tex latex={step.latex} /> : step.text}</span>
          {step.note && <span className="solution-note">{step.note}</span>}
        </li>
      ))}
    </ol>
  )
}
