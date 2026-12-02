import { addToBoard, clearBoard, drawnObjects, undoBoard, type BoardObject, type BoardState, type Draft } from './board'
import { countIntersections, snapPoints } from './snap'
import { addedText, CLEARED_TEXT, rejectText, undoText } from './texts'

/** A change of the board with its announcement. */
export interface BoardChange {
  readonly state: BoardState
  readonly message: string
  /** The object that was added; undefined if the draft was rejected. */
  readonly added?: BoardObject
}

/** Draws (or names) a draft and says what happened, including the number of new intersections. */
export function applyDraft(state: BoardState, draft: Draft): BoardChange {
  const result = addToBoard(state, draft)
  if (result.kind === 'rejected') return { state, message: rejectText(result.reason) }
  const before = countIntersections(snapPoints(state))
  const after = countIntersections(snapPoints(result.state))
  return {
    state: result.state,
    added: result.object,
    message: `${addedText(result.state, result.object, Math.max(0, after - before))}${draft.kind === 'ray' && draft.arc ? ' Mit Winkelbogen.' : ''}`,
  }
}

/** "Rückgängig" with its announcement. */
export function undoChange(state: BoardState): BoardChange {
  const { state: next, removed } = undoBoard(state)
  return { state: next, message: undoText(state, removed, next.objects.length - state.objects.length) }
}

/** "Alles löschen" with its announcement; the given figure stays. */
export function clearChange(state: BoardState): BoardChange {
  if (drawnObjects(state).length === 0) return { state, message: 'Es ist noch nichts gezeichnet.' }
  return { state: clearBoard(state), message: CLEARED_TEXT }
}
