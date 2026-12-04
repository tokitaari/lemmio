import type { Card } from '../cards/types'
import type { ConstructionTask, EquationTask, FunctionTask, GeometryTask, Task } from '../math'

/** A paragraph or list item in explanation markup (see markup.ts). */
export type Markup = string

/** Geometry tasks with a figure: area, perimeter and Rückwärts (drawing tasks are no examples). */
export type GeometryExampleTask = Extract<GeometryTask, { kind: 'area' | 'perimeter' | 'reverse' }>

/** The task of a worked example. */
export type ExampleTask = Task | EquationTask | FunctionTask | GeometryExampleTask | ConstructionTask

/**
 * A fully worked example; the solution steps come from the math core. Term
 * subtopics use a `Task`, equation subtopics an `EquationTask` (see
 * `isEquationTask`), function subtopics a `FunctionTask` (see
 * `isFunctionTask`), geometry subtopics a `GeometryExampleTask` (see
 * `isGeometryTask`), angles and constructions a `ConstructionTask` (see
 * `isConstructionTask`).
 */
export interface WorkedExample {
  title: string
  task: ExampleTask
  /** Optional remark after the solution. */
  comment?: Markup
}

/** A formula (identity) in input syntax; both sides are typeset with `toLatex` and checked for equivalence. */
export interface Formula {
  kind?: 'identity'
  id: string
  name: string
  lhs: string
  rhs: string
}

/**
 * An equivalence transformation such as `a = b ⇔ a + c = b + c`. Both
 * equations are in input syntax; the content tests check with numbers that
 * the second equation holds exactly when the first one does.
 */
export interface EquivalenceRule {
  kind: 'equivalence'
  id: string
  name: string
  from: string
  to: string
  /** Condition in input syntax, e.g. `c ≠ 0`. */
  condition?: string
}

/** How to read off the solution set, e.g. `x = c ⇒ L = {c}`. */
export interface SolutionSetRule {
  kind: 'solution-set'
  id: string
  name: string
  /** The last line, in input syntax. */
  line: string
  /** `L = {…}`, `L = { }` or `L = ℚ`; the element may be a letter. */
  set: string
}

/**
 * A definition or procedure that is no identity, e.g. the slope from two
 * points `m = (y₂ − y₁) : (x₂ − x₁)`. Written directly in LaTeX; the content
 * tests only typeset it (KaTeX, strict).
 */
export interface StatementEntry {
  kind: 'statement'
  id: string
  name: string
  latex: string
  /** Condition in LaTeX, e.g. `x_1 \neq x_2`. */
  condition?: string
}

/** An entry of the formula sheet. */
export type SheetEntry = Formula | EquivalenceRule | SolutionSetRule | StatementEntry

export interface FormulaGroup {
  title: string
  formulas: SheetEntry[]
}

export interface SubtopicContent {
  /** Explanation as a deck of cards (see src/cards); the deck id is the subtopic's `SubtopicId`. */
  cards: Card[]
  examples: WorkedExample[]
  /** Entries of the formula sheet that belong to this subtopic. */
  formulaIds: string[]
}

/** True if the example is about a linear function (it may carry an equation as well). */
export function isFunctionTask(task: ExampleTask): task is FunctionTask {
  return 'fn' in task
}

/** True if the example is about an area or a perimeter (a Rückwärts task carries an equation as well). */
export function isGeometryTask(task: ExampleTask): task is GeometryExampleTask {
  return 'shape' in task
}

/** The kinds of `ConstructionTask`: angle calculations, measured and drawn angles, constructions. */
const CONSTRUCTION_TASK_KINDS: ReadonlySet<string> = new Set<ConstructionTask['kind']>([
  'angle-calculation',
  'measure-angle',
  'draw-angle',
  'construct-triangle',
  'perpendicular-bisector',
  'angle-bisector',
])

/** True if the example is about angles or a construction. */
export function isConstructionTask(task: ExampleTask): task is ConstructionTask {
  return 'kind' in task && CONSTRUCTION_TASK_KINDS.has(task.kind)
}

/** True if the example is a linear equation solved line by line. */
export function isEquationTask(task: ExampleTask): task is EquationTask {
  return 'equation' in task && !isFunctionTask(task) && !isGeometryTask(task)
}
