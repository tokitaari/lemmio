import { Link, useParams } from 'react-router-dom'
import Breadcrumb from '../components/Breadcrumb'
import CardDeck from '../components/cards/CardDeck'
import ConstructionPractice from '../components/ConstructionPractice'
import EquationPractice from '../components/EquationPractice'
import FormulaList from '../components/FormulaList'
import FunctionPractice from '../components/FunctionPractice'
import GeometryPractice from '../components/GeometryPractice'
import IntersectionPractice from '../components/IntersectionPractice'
import Practice from '../components/Practice'
import WorkedExampleCard from '../components/WorkedExampleCard'
import { findSubtopic } from '../catalog'
import { findContent, findFormula } from '../content'
import { isConstructionSubtopic, isEquationSubtopic, isGeometrySubtopic, isTermSubtopic } from '../math'
import { isAnglePracticeSubtopic } from '../practice/constructionSession'
import { isIntersectionSubtopic, isTaskPracticeSubtopic } from '../practice/functionSession'
import NotFound from './NotFound'

/**
 * A subtopic at `/area/topic/subtopic`: explanation as a card deck, worked
 * examples, formulas and the practice area (terms are answered in one field,
 * equations are solved line by line, functions are read, typed and drawn, the
 * intersection of two lines is read and calculated, areas and perimeters are
 * calculated as a chain with a unit, angles are calculated as a chain,
 * measured and drawn with the set square; the practice of constructions
 * follows, until then the section only announces it).
 */
export default function SubtopicPage() {
  const params = useParams()
  const ref = findSubtopic(params.area, params.topic, params.subtopic)
  const content = ref && findContent(ref.id)

  if (!ref || !content) return <NotFound />
  const { id, area, topic, subtopic } = ref

  return (
    <>
      <Breadcrumb trail={[area.slug, topic.slug, subtopic.slug]} />
      <h1>{subtopic.title}</h1>
      <p className="lead">{subtopic.summary}</p>

      <section aria-labelledby="erklaerung" className="panel">
        <h2 id="erklaerung">Erklärung</h2>
        <CardDeck
          key={id}
          deck={{ id, cards: content.cards }}
          finish={
            <p>
              <a href="#uebung" className="btn btn-primary">
                Weiter zur Übung
              </a>
            </p>
          }
        />
      </section>

      <section aria-labelledby="beispiele" className="panel">
        <h2 id="beispiele">Beispiele</h2>
        {content.examples.map((example, i) => (
          <WorkedExampleCard key={example.task.key} example={example} number={i + 1} />
        ))}
      </section>

      <section aria-labelledby="formeln" className="panel">
        <h2 id="formeln">Formeln</h2>
        <FormulaList formulas={content.formulaIds.map(findFormula)} />
        <p>
          <Link to="/formelsatz">Alle Formeln im Formelsatz</Link>
        </p>
      </section>

      {/* Keyed by id: switching subtopics starts a fresh series instead of reusing the old state. */}
      {isTermSubtopic(id) && <Practice key={id} topic={id} />}
      {isEquationSubtopic(id) && <EquationPractice key={id} topic={id} />}
      {isTaskPracticeSubtopic(id) && <FunctionPractice key={id} topic={id} />}
      {isIntersectionSubtopic(id) && <IntersectionPractice key={id} topic={id} />}
      {isGeometrySubtopic(id) && <GeometryPractice key={id} topic={id} />}
      {isAnglePracticeSubtopic(id) && <ConstructionPractice key={id} topic={id} />}
      {isConstructionSubtopic(id) && !isAnglePracticeSubtopic(id) && (
        <section aria-labelledby="uebung" className="panel">
          <h2 id="uebung">Übung</h2>
          <p>Übungsaufgaben zu diesem Teilthema folgen bald.</p>
        </section>
      )}
    </>
  )
}
