import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type RefObject } from 'react'
import { createBoard, lengthText, type BoardState, type BoardTool } from '../construction'
import {
  legAngle,
  type ConstructionFigure,
  type ConstructionSubtopicId,
  type ConstructionTask,
  type ElementCheck,
  type Rng,
} from '../math'
import {
  attemptOf,
  createConstructionSession,
  currentConstructionTask,
  drawnLeg,
  generatePracticeSeries,
  isBuildTask,
  namesToGive,
  nextConstructionTask,
  revealConstructionSolution,
  submitAngleCalculation,
  submitConstruction,
  submitDrawnAngle,
  submitMeasuredAngle,
  type BuildTask,
  type ConstructionFeedback,
  type ConstructionSession,
} from '../practice/constructionSession'
import { finishedBetween, isSeriesOver, isTaskFinished } from '../practice/session'
import { useSubtopicProgress } from '../practice/useSubtopicProgress'
import { angleCalculationKeys, measureKeys } from './angleKeys'
import Chip from './Chip'
import ConstructionBoard from './construction/ConstructionBoard'
import ConstructionSheet from './construction/ConstructionSheet'
import ConstructionSolutionSteps from './ConstructionSolutionSteps'
import InputEcho from './InputEcho'
import MathInput from './MathInput'
import PracticeProgress from './PracticeProgress'
import SeriesSummary from './SeriesSummary'
import AngleFigure from './shapes/AngleFigure'
import SkillPath from './SkillPath'
import Unreadable from './Unreadable'

interface ConstructionPracticeProps {
  topic: ConstructionSubtopicId
  /** Source of randomness for the series; tests pass a seeded one. */
  rng?: Rng
}

type TextTask = Extract<ConstructionTask, { kind: 'angle-calculation' | 'measure-angle' }>
type DrawTask = Extract<ConstructionTask, { kind: 'draw-angle' }>
type BoardTask = Extract<ConstructionTask, { kind: 'measure-angle' | 'draw-angle' }> | BuildTask

/** Degrees as text with a decimal comma, e.g. 127,5°. */
function degrees(value: number): string {
  return `${String(value).replace('.', ',')}°`
}

/** Tools for a bisector: only compass and line, so that it is constructed and not measured. */
const BISECTOR_TOOLS: readonly BoardTool[] = ['compass', 'line']
const SET_SQUARE_ONLY: readonly BoardTool[] = ['set-square']

/** How the board is set up for a task: tools, names to give, set square mode and accessible name. */
function boardSetup(task: BoardTask): {
  tools?: readonly BoardTool[]
  pointNames?: readonly string[]
  setSquare: 'read' | 'full'
  label: string
} {
  switch (task.kind) {
    case 'measure-angle':
      return { tools: SET_SQUARE_ONLY, setSquare: 'read', label: `Blatt: Winkel ${task.name} messen` }
    case 'draw-angle':
      return { tools: SET_SQUARE_ONLY, setSquare: 'full', label: `Blatt: Winkel ${task.name} antragen` }
    case 'construct-triangle':
      return { pointNames: namesToGive(task), setSquare: 'full', label: 'Blatt: Dreieck ABC konstruieren' }
    case 'perpendicular-bisector':
      return { tools: BISECTOR_TOOLS, setSquare: 'full', label: 'Blatt: Mittelsenkrechte von AB konstruieren' }
    case 'angle-bisector':
      return { tools: BISECTOR_TOOLS, setSquare: 'full', label: 'Blatt: Winkelhalbierende von α konstruieren' }
  }
}

/**
 * Practice area about angles and constructions. A calculation is written as
 * one chain (`γ = 180° − α − β = 180° − 50° − 60° = 70°`) below the figure.
 * An angle is measured with the set square on the construction board (read
 * only) and its degrees are typed. An angle is drawn with the set square on
 * the board; "Prüfen" takes the last ray from the vertex as the second leg.
 * A triangle is constructed with all tools and its vertices are named;
 * "Prüfen" checks the given sides and angles at the named vertices. A
 * perpendicular or angle bisector is constructed with compass and line;
 * "Prüfen" takes the last line drawn.
 */
export default function ConstructionPractice({ topic, rng = Math.random }: ConstructionPracticeProps) {
  const [session, setSession] = useState(() => createConstructionSession(generatePracticeSeries(topic, rng)))
  const [text, setText] = useState('')
  // The board of the current task; null until the learner draws something (then the start figure is used).
  const [board, setBoard] = useState<{ index: number; state: BoardState } | null>(null)
  const { progress, saveFailed, record, reset } = useSubtopicProgress(topic)

  const ids = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const boardRef = useRef<HTMLDivElement>(null)
  const solutionRef = useRef<HTMLHeadingElement>(null)
  const summaryRef = useRef<HTMLHeadingElement>(null)
  // Set by handlers that start a new task; the effect below moves the focus once it is rendered.
  const focusStart = useRef(false)

  const task = currentConstructionTask(session)
  const finished = isTaskFinished(session)
  const over = isSeriesOver(session)
  // Narrowed once here: JSX conditions do not narrow `task` for later expressions.
  const textTask: TextTask | null = task?.kind === 'angle-calculation' || task?.kind === 'measure-angle' ? task : null
  const buildTask: BuildTask | null = task && isBuildTask(task) ? task : null
  const boardTask: BoardTask | null = task?.kind === 'measure-angle' || task?.kind === 'draw-angle' ? task : buildTask
  const sheetTask: DrawTask | BuildTask | null = task?.kind === 'draw-angle' ? task : buildTask
  const startBoard = useMemo(() => (boardTask ? createBoard(boardTask.figure) : null), [boardTask])
  const boardState = board && board.index === session.index ? board.state : startBoard

  useEffect(() => {
    const start = focusStart.current
    focusStart.current = false
    if (isTaskFinished(session) || (!start && session.feedback === null)) return
    const current = currentConstructionTask(session)
    if (current && (current.kind === 'draw-angle' || isBuildTask(current))) {
      boardRef.current?.querySelector<SVGSVGElement>('[role="application"]')?.focus()
    } else inputRef.current?.focus()
  }, [session])

  // Screen readers and small screens land on the model solution right after the task is finished.
  useEffect(() => {
    if (finished) solutionRef.current?.focus()
  }, [finished])

  useEffect(() => {
    if (over) summaryRef.current?.focus()
  }, [over])

  const apply = (next: ConstructionSession) => {
    const done = finishedBetween(session, next)
    setSession(next)
    if (done) record(done.correct, done.series)
  }

  const onBoard = (state: BoardState) => setBoard({ index: session.index, state })

  const onSubmitText = (e: FormEvent) => {
    e.preventDefault()
    if (task?.kind === 'angle-calculation') apply(submitAngleCalculation(session, text))
    else apply(submitMeasuredAngle(session, text))
  }

  const onSubmitDrawing = (e: FormEvent) => {
    e.preventDefault()
    if (task?.kind !== 'draw-angle' || !boardState) return
    apply(submitDrawnAngle(session, drawnLeg(boardState, task.vertex)))
  }

  const onSubmitConstruction = (e: FormEvent) => {
    e.preventDefault()
    if (!boardState) return
    apply(submitConstruction(session, boardState))
  }

  const onReveal = () => apply(revealConstructionSolution(session))

  const clearEntry = () => {
    setText('')
    setBoard(null)
  }

  const startSeries = () => {
    focusStart.current = true
    setSession(createConstructionSession(generatePracticeSeries(topic, rng)))
    clearEntry()
  }

  const onNext = () => {
    focusStart.current = true
    setSession(nextConstructionTask(session))
    clearEntry()
  }

  const onReset = () => {
    reset()
    startSeries()
  }

  return (
    <section aria-labelledby="uebung" className="panel practice">
      <h2 id="uebung">Übung</h2>

      <PracticeProgress progress={progress} saveFailed={saveFailed} onReset={onReset} />

      {over || !task ? (
        <SeriesSummary series={session} summaryRef={summaryRef} onRestart={startSeries} />
      ) : (
        <div className="practice-task">
          <SkillPath
            total={session.tasks.length}
            outcomes={session.outcomes}
            current={session.index}
            label="Fortschritt in dieser Serie"
          />
          <p className="practice-counter">
            Aufgabe {session.index + 1} von {session.tasks.length}
          </p>
          <p className="example-instruction">{task.instruction}</p>

          {!finished && task.kind === 'angle-calculation' && (
            <div className="example-figure">
              <AngleFigure figure={task.figure} label="Figur zur Aufgabe" />
            </div>
          )}

          {!finished && boardTask && boardState && (
            <div ref={boardRef} className="construction-practice-board">
              {/* Keyed by the task: tool and cursor of the board start fresh. */}
              <ConstructionBoard
                key={`${session.index}-${boardTask.key}`}
                state={boardState}
                onChange={onBoard}
                {...boardSetup(boardTask)}
              />
            </div>
          )}

          <div role="status" className="practice-feedback-region">
            {session.feedback && <FeedbackMessage feedback={session.feedback} task={task} />}
          </div>

          {!finished && textTask && (
            <TextEntry
              id={`${ids}-text`}
              task={textTask}
              value={text}
              onChange={setText}
              onSubmit={onSubmitText}
              onReveal={onReveal}
              inputRef={inputRef}
            />
          )}

          {!finished && task.kind === 'draw-angle' && (
            <form onSubmit={onSubmitDrawing} noValidate className="construction-entry">
              <p className="practice-hint">{drawHint(task)}</p>
              <div className="practice-actions">
                <button type="submit" className="btn btn-primary">
                  Prüfen
                </button>
                <button type="button" className="btn btn-secondary" onClick={onReveal}>
                  Lösung anzeigen
                </button>
              </div>
            </form>
          )}

          {!finished && buildTask && (
            <form onSubmit={onSubmitConstruction} noValidate className="construction-entry">
              <p className="practice-hint">{buildHint(buildTask)}</p>
              <div className="practice-actions">
                <button type="submit" className="btn btn-primary">
                  Prüfen
                </button>
                <button type="button" className="btn btn-secondary" onClick={onReveal}>
                  Lösung anzeigen
                </button>
              </div>
            </form>
          )}

          {finished && (
            <section aria-labelledby={`${ids}-musterloesung`} className="practice-solution">
              <h3 id={`${ids}-musterloesung`} ref={solutionRef} tabIndex={-1}>
                Musterlösung
              </h3>
              {sheetTask ? (
                <SolutionSheet task={sheetTask} feedback={session.feedback} />
              ) : (
                <SolutionFigure figure={task.figure} />
              )}
              <ConstructionSolutionSteps task={task} />
              <button type="button" className="btn btn-primary" onClick={onNext}>
                {session.index + 1 < session.tasks.length ? 'Nächste Aufgabe' : 'Ergebnis ansehen'}
              </button>
            </section>
          )}
        </div>
      )}
    </section>
  )
}

/** The figure with the angle asked for filled in ("γ = 70°" instead of "γ = ?"). */
function solvedFigure(figure: ConstructionFigure): ConstructionFigure {
  return { ...figure, angles: figure.angles.map((angle) => ({ ...angle, given: true })) }
}

function SolutionFigure({ figure }: { figure: ConstructionFigure }) {
  const solved = useMemo(() => solvedFigure(figure), [figure])
  return (
    <div className="example-figure">
      <AngleFigure figure={solved} label="Figur zur Musterlösung" />
    </div>
  )
}

/** What the learner's own figure is called in the model solution. */
const ATTEMPT_NAMES: Readonly<Record<DrawTask['kind'] | BuildTask['kind'], string>> = {
  'draw-angle': 'Dein Schenkel',
  'construct-triangle': 'Dein Dreieck',
  'perpendicular-bisector': 'Deine Linie',
  'angle-bisector': 'Deine Linie',
}

const SOLUTION_NOTES: Readonly<Record<DrawTask['kind'] | BuildTask['kind'], string>> = {
  'draw-angle': 'Der Schenkel auf der anderen Seite von SP ist ebenso richtig.',
  'construct-triangle': 'Am anderen Schnittpunkt (gespiegelt) ist das Dreieck ebenso richtig.',
  'perpendicular-bisector': 'Die Mittelsenkrechte geht durch die Mitte von AB und steht senkrecht auf AB.',
  'angle-bisector': 'Die Winkelhalbierende geht durch S und teilt α in zwei gleiche Winkel.',
}

/** The construction of the model solution, and the learner's own wrong figure dashed in red. */
function SolutionSheet({ task, feedback }: { task: DrawTask | BuildTask; feedback: ConstructionFeedback | null }) {
  const attempt = useMemo(() => attemptOf(feedback), [feedback])
  const own = ATTEMPT_NAMES[task.kind]
  return (
    <figure className="example-figure">
      <ConstructionSheet
        task={task}
        label="Blatt zur Musterlösung"
        attempt={attempt}
        attemptLabel={`${own} gestrichelt in Rot`}
      />
      <figcaption className="area-caption">
        {attempt.length > 0 ? `Lösung durchgezogen, ${own.charAt(0).toLowerCase()}${own.slice(1)} gestrichelt in Rot. ` : ''}
        {SOLUTION_NOTES[task.kind]}
      </figcaption>
    </figure>
  )
}

function buildHint(task: BuildTask): string {
  switch (task.kind) {
    case 'construct-triangle': {
      const [first, second] = namesToGive(task)
      return `Konstruiere mit Lineal, Zirkel und Geodreieck. Benenne dann die Ecken ${first} und ${second} mit „Punkt benennen“. Geprüft werden die gegebenen Seiten und Winkel an den Ecken; welchen der beiden Schnittpunkte du nimmst, ist egal.`
    }
    case 'perpendicular-bisector':
      return 'Konstruiere mit Zirkel und Gerade: zwei Kreise mit demselben Radius um A und um B, dann die Gerade durch ihre Schnittpunkte. Geprüft wird die zuletzt gezeichnete Gerade.'
    case 'angle-bisector':
      return 'Konstruiere mit Zirkel und Gerade: ein Kreis um S schneidet die Schenkel, um diese Schnittpunkte zwei Kreise mit demselben Radius, dann die Gerade durch S und ihren Schnittpunkt. Geprüft wird die zuletzt gezeichnete Gerade.'
  }
}

/** Value of a side or angle as text, rounded to 0,1 (e.g. „5,5 cm“, „48,2°“). */
function elementValue(check: ElementCheck, value: number): string {
  const side = check.element === 'a' || check.element === 'b' || check.element === 'c'
  return side ? lengthText(value) : degrees(Math.round(value * 10) / 10)
}

function drawHint(task: DrawTask): string {
  const reflex =
    task.value > 180
      ? ` Ein überstumpfer Winkel: Trage 360° − ${task.value}° = ${360 - task.value}° an, auf der anderen Seite liegt dann ${task.name}.`
      : ''
  return `Wähle das Geodreieck und tippe auf S: Die Nullkante legt sich auf SP. Tippe dann auf der Skala auf die Gradzahl, so entsteht der zweite Schenkel.${reflex} Geprüft wird der zuletzt gezeichnete Strahl von S.`
}

interface TextEntryProps {
  id: string
  task: TextTask
  value: string
  onChange: (value: string) => void
  onSubmit: (e: FormEvent) => void
  onReveal: () => void
  inputRef: RefObject<HTMLInputElement | null>
}

/** The chain of a calculation, or the degrees of a measured angle. */
function TextEntry({ id, task, value, onChange, onSubmit, onReveal, inputRef }: TextEntryProps) {
  const calculating = task.kind === 'angle-calculation'
  const unknown = calculating ? task.calculation.unknown : task.name
  const keys = calculating ? angleCalculationKeys(unknown) : measureKeys(unknown)
  const hint = calculating
    ? `Schreibe die Rechnung als Kette: gesuchter Winkel, Rechnung mit Winkeln, eingesetzt, Ergebnis, z. B. γ = 180° − α − β = 180° − 50° − 60° = 70°. Das Gradzeichen darfst du weglassen; α, β, γ, δ auch als alpha, beta, gamma, delta.`
    : `Lege das Geodreieck mit der Mitte an S und lies auf der Skala ab, die auf SP mit 0° beginnt. Ist der Winkel überstumpf (größer als 180°), miss den Winkel zwischen den Schenkeln und rechne 360° minus diesen Wert. Gib nur die Gradzahl an, z. B. ${unknown} = 47°.`
  return (
    <form onSubmit={onSubmit} noValidate className="construction-entry">
      <label htmlFor={id} className="practice-label">
        {calculating ? 'Deine Rechnung' : 'Gemessener Winkel'}
      </label>
      <MathInput id={id} value={value} onChange={onChange} keys={keys} inputRef={inputRef} describedBy={`${id}-hint`} />
      <p id={`${id}-hint`} className="practice-hint">
        {hint}
      </p>
      <div className="practice-actions">
        <button type="submit" className="btn btn-primary">
          Prüfen
        </button>
        <button type="button" className="btn btn-secondary" onClick={onReveal}>
          Lösung anzeigen
        </button>
      </div>
    </form>
  )
}

function okChip(ok: boolean, text: string) {
  return <Chip ok={ok}>{ok ? `${text} ok` : `${text} nicht ok`}</Chip>
}

const CORRECT_CHIP: Readonly<Record<ConstructionTask['kind'], string>> = {
  'angle-calculation': 'Rechnung ok',
  'measure-angle': 'Messung ok',
  'draw-angle': 'Winkel ok',
  'construct-triangle': 'Dreieck ok',
  'perpendicular-bisector': 'Konstruktion ok',
  'angle-bisector': 'Konstruktion ok',
}

function FeedbackMessage({ feedback, task }: { feedback: ConstructionFeedback; task: ConstructionTask }) {
  const name = task.kind === 'angle-calculation' ? task.calculation.unknown : 'name' in task ? task.name : 'α'
  switch (feedback.kind) {
    case 'invalid':
      return (
        <Unreadable
          what={task.kind === 'angle-calculation' ? 'Die Rechnung' : 'Den Winkel'}
          error={feedback.error}
          input={feedback.input}
        />
      )
    case 'form':
      return (
        <div className="feedback feedback-form">
          <p>Fast: Das stimmt, ist aber noch nicht in der gewünschten Form.</p>
          <div className="chips">
            <Chip ok={false}>Form nicht ok</Chip>
          </div>
          <p>{feedback.hint.message}</p>
          {feedback.span && (
            <InputEcho
              input={feedback.input}
              position={feedback.span.start}
              length={feedback.span.end - feedback.span.start}
            />
          )}
        </div>
      )
    case 'calculation-wrong':
      return (
        <div className="feedback feedback-wrong">
          <p>✗ Leider falsch.</p>
          <div className="chips">{okChip(feedback.result, 'Ergebnis')}</div>
          {feedback.consistent ? (
            <p>Du hast richtig gerechnet, aber der Ansatz passt nicht zu dieser Figur.</p>
          ) : (
            <>
              <p>Ab der markierten Stelle stimmt die Rechnung nicht.</p>
              {feedback.at && (
                <InputEcho
                  input={feedback.input}
                  position={feedback.at.span.start}
                  length={feedback.at.span.end - feedback.at.span.start}
                />
              )}
            </>
          )}
        </div>
      )
    case 'measure-wrong':
      return (
        <div className="feedback feedback-wrong">
          <p>
            ✗ Leider falsch: {name} ist nicht {degrees(feedback.given)}.
          </p>
          <div className="chips">
            <Chip ok={false}>Messung nicht ok</Chip>
          </div>
          {feedback.mistake === 'other-scale' && (
            <p>Du hast wohl auf der anderen Skala abgelesen. Lies auf der Skala ab, die auf SP mit 0° beginnt.</p>
          )}
          {feedback.mistake === 'inner-angle' && (
            <p>
              Das ist der Winkel zwischen den Schenkeln. {name} ist überstumpf: Rechne 360° minus diesen Wert.
            </p>
          )}
        </div>
      )
    case 'missing-leg':
      return (
        <p className="feedback feedback-form">
          Zeichne zuerst den zweiten Schenkel: mit dem Geodreieck einen Strahl von S.
        </p>
      )
    case 'draw-wrong': {
      const target = task.kind === 'draw-angle' ? task.value : 0
      return (
        <div className="feedback feedback-wrong">
          <p>
            ✗ Leider falsch. Dein Schenkel bildet mit SP einen Winkel von {degrees(feedback.measured)}
            {target > 180 ? `; für ${name} = ${target}° müssen es ${legAngle(target)}° sein.` : '.'}
          </p>
          <div className="chips">
            <Chip ok={false}>Winkel nicht ok</Chip>
          </div>
          {feedback.mistake === 'other-scale' && (
            <p>Du hast wohl auf der anderen Skala angetragen. Nimm die Skala, die auf SP mit 0° beginnt.</p>
          )}
        </div>
      )
    }
    case 'missing-vertices':
      return (
        <p className="feedback feedback-form">
          {feedback.vertices.length > 0
            ? `Benenne noch ${feedback.vertices.join(' und ')} mit dem Werkzeug „Punkt benennen“.`
            : 'Benenne zuerst alle Ecken.'}
        </p>
      )
    case 'degenerate':
      return (
        <p className="feedback feedback-form">
          A, B und C liegen auf einer Geraden. Prüfe die Namen: Die Ecken müssen ein Dreieck bilden.
        </p>
      )
    case 'triangle-wrong':
      return (
        <div className="feedback feedback-wrong">
          <p>✗ Leider falsch: Nicht alle gegebenen Stücke stimmen.</p>
          <div className="chips">
            {feedback.elements.map((check) => (
              <Chip key={check.element} ok={check.ok}>
                {check.ok ? `${check.element} ok` : `${check.element} nicht ok`}
              </Chip>
            ))}
          </div>
          <ul className="construction-elements">
            {feedback.elements
              .filter((check) => !check.ok)
              .map((check) => (
                <li key={check.element}>
                  {check.element} ist in deinem Dreieck {elementValue(check, check.actual)} statt{' '}
                  {elementValue(check, check.expected)}.
                </li>
              ))}
          </ul>
        </div>
      )
    case 'missing-line':
      return (
        <p className="feedback feedback-form">
          Zeichne zuerst die Linie: mit dem Werkzeug „Gerade“ durch zwei Punkte.
        </p>
      )
    case 'line-wrong': {
      const angle = task.kind === 'angle-bisector'
      const what = angle ? 'Winkelhalbierende' : 'Mittelsenkrechte'
      const through = angle ? 'Durch S' : 'Durch die Mitte von AB'
      const direction = angle ? 'Halbiert α' : 'Senkrecht zu AB'
      return (
        <div className="feedback feedback-wrong">
          <p>✗ Leider falsch: Die zuletzt gezeichnete Linie ist nicht die {what}.</p>
          <div className="chips">
            {okChip(feedback.through, through)}
            {okChip(feedback.direction, direction)}
          </div>
        </div>
      )
    }
    case 'correct':
      return (
        <div className="feedback feedback-correct">
          <p>✓ Richtig!</p>
          <div className="chips">
            <Chip ok>{CORRECT_CHIP[task.kind]}</Chip>
          </div>
        </div>
      )
    case 'revealed':
      return <p className="feedback feedback-wrong">Hier ist die Musterlösung. Die Aufgabe zählt als nicht gelöst.</p>
  }
}
