/**
 * Angles and triangle constructions: floating-point geometry with ε
 * (directions in degrees, intersections of lines, rays, segments, circles
 * and arcs), triangles from SSS, SWS and WSW (with SsW and WWW as
 * counterexamples), angle calculations with α–δ and °, checks for measured
 * and drawn angles, constructed triangles, perpendicular and angle bisectors,
 * and task generators with worked solutions (constructions as a list of
 * steps with what is drawn).
 *
 * Unlike ./geometry, which is exact, this module compares in floating point:
 * circle intersections and angles such as 37° are irrational. The tools snap
 * to 0,5 cm and 1°, so figures on the grid are exact up to EPS_LENGTH and
 * EPS_ANGLE (0,01 cm and 0,01°); one grid step off is wrong.
 *
 * Typical use in the UI:
 *
 *   const task = generateConstructionTask('geometrie/winkel-und-dreiecke/winkelsumme', Math.random)
 *   if (task.kind === 'angle-calculation') checkAngleCalculation(task.calculation, 'γ = 180° − α − β = 180° − 50° − 60° = 70°')
 *   if (task.kind === 'measure-angle') checkAngleValue(task, '47°')
 *   if (task.kind === 'draw-angle') checkDrawnAngle(task, end)
 *   if (task.kind === 'construct-triangle') checkConstructedTriangle(task.given, { A, B, C })
 */
export {
  angleChainToLatex,
  angleChainToText,
  angleChainValues,
  angleMistake,
  angleNameToLatex,
  angleTerm,
  angleTermToLatex,
  angleTermToText,
  checkAngleCalculation,
  checkAngleValue,
  degreesLatex,
  degreesTerm,
  degreesText,
  differenceTerm,
  dividedTerm,
  evaluateAngleTerm,
  insertAngles,
  sumTerm,
  timesTerm,
  type AngleCalculationCheckResult,
  type AngleMistake,
  type AngleTerm,
  type AngleValueCheckResult,
} from './angleCalculation'
export {
  ANGLE_NAMES,
  isAngleName,
  normalizeAngleInput,
  parseAngleChain,
  type AngleChainTerm,
  type ParsedAngleChain,
} from './angleInput'
export {
  bisectorDirection,
  checkAngleBisector,
  checkConstructedTriangle,
  checkDrawnAngle,
  checkPerpendicularBisector,
  type BisectorCheckResult,
  type DrawnAngleCheckResult,
  type ElementCheck,
  type TriangleCheckResult,
} from './checks'
export {
  ccwAngle,
  curveContains,
  directionOf,
  distanceBetween,
  distanceToLine,
  EPS_ANGLE,
  EPS_LENGTH,
  innerAngle,
  intersectCurves,
  legAngle,
  midpointOf,
  normalizeDegrees,
  polarPoint,
  pt,
  roundToHalf,
  sameAngle,
  sameDirection,
  sameLength,
  sameLineDirection,
  samePoint,
} from './geometry'
export { elementLatex, elementText } from './steps'
export {
  ANGLE_KINDS,
  buildAngleBisectorTask,
  buildDrawAngleTask,
  buildEquilateralAngleTask,
  buildExteriorAngleTask,
  buildIsoscelesTask,
  buildMeasureAngleTask,
  buildPerpendicularBisectorTask,
  buildSupplementaryTask,
  buildThirdAngleTask,
  buildTriangleConstructionTask,
  buildVerticalAngleTask,
  CONSTRUCTION_SERIES_LENGTH,
  CONSTRUCTION_SHEET,
  CONSTRUCTION_SUBTOPIC_IDS,
  constructionGenerators,
  constructionSeriesVariants,
  generateConstructionSeries,
  generateConstructionTask,
  type ConstructionSeriesOptions,
} from './tasks'
export {
  angleType as triangleAngleType,
  placeTriangle,
  sideType as triangleSideType,
  solveTriangle,
  triangleCase,
  triangleFromPoints,
  type TriangleCase,
  type TriangleSolution,
} from './triangle'
export type {
  AngleCalculationKey,
  AngleMark,
  AngleName,
  ConstructionAction,
  ConstructionFigure,
  ConstructionStep,
  ConstructionTask,
  ConstructionTaskGenerator,
  ConstructionTaskKind,
  Curve,
  Pt,
  SideName,
  TriangleAngleName,
  TriangleData,
  TriangleElement,
  TriangleGiven,
  VertexName,
} from './types'
