/**
 * Construction board: pure state and logic without React; the component is
 * src/components/construction/ConstructionBoard.tsx.
 *
 * The set square (Geodreieck, ./setSquare) lies with its centre on a snap
 * point; its zero edge snaps onto lines through it, it reads angles on two
 * scales and draws rays at an angle together with an angle mark. Angle marks
 * and equal ticks of a task's figure are given objects without snap points.
 *
 * The sheet is 12 × 10 cm (y pointing up) with points, segments, lines, rays
 * and circles. Tools start on snap points (Fangpunkte: named points, ends of
 * segments, intersections of curves via `intersectCurves` of src/math) and
 * snap to the raster of E5: lengths and radii 0,5 cm, directions 1°. A
 * segment may also end exactly on a snap point. Every change returns a new
 * state, and "Rückgängig" goes back one change at a time.
 *
 * Typical use:
 *
 *   let board = createBoard(task.figure)
 *   const snaps = snapPoints(board)
 *   const outcome = keyStep(board, snaps, 'compass', cursor, 'enter', ['C'])
 *   if (outcome?.draft) board = applyDraft(board, outcome.draft).state
 *   pointNamed(board, 'C') // the vertex the learner constructed
 */
export { applyDraft, clearChange, undoChange, type BoardChange } from './actions'
export {
  addToBoard,
  canUndo,
  clearBoard,
  createBoard,
  curveOf,
  drawnObjects,
  MAX_RADIUS,
  nameAt,
  namedPoints,
  onSheet,
  pointNamed,
  segmentLength,
  SHEET,
  undoBoard,
  type AddResult,
  type BoardCurve,
  type BoardMark,
  type BoardObject,
  type BoardPoint,
  type BoardState,
  type Draft,
  type RejectReason,
  type Sheet,
} from './board'
export {
  boardMarks,
  boardNameBox,
  boardNameBoxAt,
  boardNameBoxes,
  boardNameOffset,
  boardNamePlacement,
  boardNamePlaces,
  type BoardNamePlace,
  type NameAnchor,
} from './marks'
export {
  aimCursor,
  BOARD_TOOLS,
  boardKey,
  cursorAnchor,
  cursorDraft,
  FIRST_LENGTH,
  keyStep,
  nameDraft,
  nextPointName,
  placeSquare,
  rulerEnd,
  START_CURSOR,
  startCursor,
  type BoardCursor,
  type BoardKey,
  type BoardTool,
  type KeyOutcome,
} from './cursor'
export {
  alignedLeg,
  alignments,
  alignText,
  ALIGN_SNAP,
  crossingAt,
  crossings,
  firstMark,
  firstRotation,
  legLabel,
  legsAt,
  legText,
  LENS_SPAN,
  lensTicks,
  MARK_SNAP,
  markText,
  markToward,
  NO_CROSSING_TEXT,
  NO_LEG_TEXT,
  placedText,
  PUT_AWAY_TEXT,
  readingText,
  rotationToward,
  SCALE_END_TEXT,
  SET_SQUARE,
  squareDraft,
  squareZone,
  TURN_SLACK,
  type Alignment,
  type Crossing,
  type Leg,
  type SetSquareMode,
} from './setSquare'
export {
  clipLineToSheet,
  clipRayToSheet,
  countIntersections,
  DIRECTION_PAGE,
  DIRECTION_STEP,
  fitLength,
  LENGTH_STEP,
  maxLengthOnSheet,
  MIN_LENGTH,
  nearestSnap,
  RADIUS_PAGE,
  rasterDirection,
  rasterRadius,
  rasterSegment,
  segmentEnd,
  snapIndex,
  snapPoints,
  type SnapOrigin,
  type SnapPoint,
  type SnapSide,
} from './snap'
export {
  addedText,
  boardDescription,
  CLEARED_TEXT,
  curveShort,
  cursorText,
  directionText,
  KEYBOARD_HELP,
  lengthText,
  objectText,
  previewLabel,
  rejectText,
  snapText,
  stepHint,
  TOOL_LABELS,
  undoText,
} from './texts'
