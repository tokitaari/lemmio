import { isConstructionTask, isEquationTask, isFunctionTask, isGeometryTask, type WorkedExample } from '../content'
import type { ConstructionTask } from '../math'
import ConstructionSheet from './construction/ConstructionSheet'
import ConstructionSolutionSteps from './ConstructionSolutionSteps'
import EquationSolutionSteps from './EquationSolutionSteps'
import FunctionExamplePlane from './FunctionExamplePlane'
import FunctionSolutionSteps from './FunctionSolutionSteps'
import GeometrySolutionSteps from './GeometrySolutionSteps'
import AngleFigure from './shapes/AngleFigure'
import ShapeFigure from './shapes/ShapeFigure'
import RichText from './RichText'
import SolutionSteps from './SolutionSteps'

interface WorkedExampleCardProps {
  example: WorkedExample
  number: number
}

export default function WorkedExampleCard({ example, number }: WorkedExampleCardProps) {
  const headingId = `beispiel-${number}`
  return (
    <article className="example" aria-labelledby={headingId}>
      <h3 id={headingId}>
        Beispiel {number}: {example.title}
      </h3>
      <p className="example-instruction">{example.task.instruction}</p>
      {isGeometryTask(example.task) ? (
        <>
          <div className="example-figure">
            <ShapeFigure figure={example.task.figure} label="Figur zum Beispiel" />
          </div>
          <GeometrySolutionSteps task={example.task} />
        </>
      ) : isFunctionTask(example.task) ? (
        <>
          <FunctionExamplePlane task={example.task} />
          <FunctionSolutionSteps task={example.task} />
        </>
      ) : isConstructionTask(example.task) ? (
        <>
          <div className="example-figure">
            <ConstructionFigure task={example.task} />
          </div>
          <ConstructionSolutionSteps task={example.task} />
        </>
      ) : isEquationTask(example.task) ? (
        <EquationSolutionSteps task={example.task} />
      ) : (
        <SolutionSteps task={example.task} />
      )}
      {example.comment && (
        <p className="example-comment">
          <RichText text={example.comment} />
        </p>
      )}
    </article>
  )
}

/**
 * Figure of a worked example about angles: the angle figure of a calculation
 * or a measurement (the angle asked for marked with "?"), the finished
 * drawing on the sheet for a drawn angle or a construction.
 */
function ConstructionFigure({ task }: { task: ConstructionTask }) {
  if (task.kind === 'angle-calculation' || task.kind === 'measure-angle') {
    return <AngleFigure figure={task.figure} label="Figur zum Beispiel" />
  }
  return <ConstructionSheet task={task} label="Konstruktion zum Beispiel" />
}
