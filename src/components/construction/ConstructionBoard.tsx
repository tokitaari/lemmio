import { useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  aimCursor,
  alignText,
  applyDraft,
  BOARD_TOOLS,
  boardDescription,
  boardKey,
  boardMarks,
  boardNameOffset,
  boardNamePlaces,
  canUndo,
  clearChange,
  clipLineToSheet,
  clipRayToSheet,
  cursorAnchor,
  cursorDraft,
  crossings,
  cursorText,
  drawnObjects,
  KEYBOARD_HELP,
  keyStep,
  legsAt,
  markText,
  nameDraft,
  nearestSnap,
  nextPointName,
  objectText,
  placedText,
  placeSquare,
  previewLabel,
  PUT_AWAY_TEXT,
  rulerEnd,
  snapPoints,
  squareDraft,
  squareZone,
  START_CURSOR,
  startCursor,
  stepHint,
  TOOL_LABELS,
  undoChange,
  type BoardCursor,
  type BoardNamePlace,
  type BoardObject,
  type BoardState,
  type BoardTool,
  type Draft,
  type SetSquareMode,
  type Sheet,
} from '../../construction'
import { distanceBetween, normalizeDegrees, polarPoint, samePoint, type Pt } from '../../math'
import AngleMarkDrawing from '../shapes/AngleMarkDrawing'
import SetSquareLens from './SetSquareLens'
import SetSquareShape from './SetSquareShape'

export interface ConstructionBoardProps {
  /** The board; the caller keeps it (e.g. `createBoard(task.figure)`) and stores every change from `onChange`. */
  state: BoardState
  onChange: (state: BoardState) => void
  /** Tools in the radio group; by default all, the name tool only with `pointNames`. */
  tools?: readonly BoardTool[]
  /**
   * Names the learner may give to snap points, e.g. ["B", "C"]. While more
   * than one is free, the name tool shows a radio group "Name"; the first
   * free name in this order is chosen at the start.
   */
  pointNames?: readonly string[]
  /** Accessible name in front of the sheet description. */
  label?: string
  /** `read`: the set square only measures (measuring tasks); `full` (default) also draws angles. */
  setSquare?: SetSquareMode
}

/** SVG units per cm (like the coordinate plane and the figures). */
const SCALE = 20

/** Space around the sheet in SVG units, for names at the edge. */
const MARGIN = 12

/** Snap radius on the screen in px (the hit circle of the points on the coordinate plane). */
const SNAP_PX = 22

/** A press that moves less than this (in cm) is a tap, not a drag. */
const TAP_SLACK = 0.3

/** Spacing of the squared paper in cm. */
const GRID_STEP = 0.5

const MISSED_TEXT = 'Beginne an einem Punkt oder Schnittpunkt.'
const SQUARE_MISSED_TEXT = 'Tippe auf die Skala, um anzutragen, an die Mitte, um zu drehen, oder auf einen anderen Punkt.'

interface Gesture {
  pointerId: number
  /** Where the press started, in cm. */
  origin: Pt
  moved: boolean
  /** True if the press happened in the second step (tap on the end). */
  second: boolean
}

function toView(p: Pt, sheet: Sheet): { x: number; y: number } {
  return { x: p.x * SCALE + 0, y: (sheet.height - p.y) * SCALE + 0 }
}

function gridValues(max: number): number[] {
  const values: number[] = []
  for (let i = 0; i * GRID_STEP <= max + 1e-9; i++) values.push(i * GRID_STEP)
  return values
}

/** The cursor after a draft was drawn: back to choosing, at the end, target or center. */
function afterDraw(cursor: BoardCursor): BoardCursor {
  if (cursor.step === 'ruler') return { step: 'choose', at: rulerEnd(cursor) ?? cursor.start }
  if (cursor.step === 'line') return { step: 'choose', at: cursor.target ?? cursor.start }
  return { step: 'choose', at: cursorAnchor(cursor) }
}

/**
 * Construction board: a sheet of 12 × 10 cm on squared paper (0,5 cm)
 * without axes, with ruler (segments), lines through two points, compass
 * (full circles, cut at the edge of the sheet), set square (Geodreieck:
 * measure angles, draw rays at an angle with an angle mark) and names for
 * points. Angle marks and equal ticks of the task's figure are drawn too.
 *
 * Set square: tap a snap point to lay its centre there (zero edge on the
 * first line through it), drag to turn it (the middle line follows the
 * pointer, the zero edge snaps onto lines). Lying still, a lens below the
 * sheet magnifies the scale at the mark; tapping or dragging on the side of
 * the scale moves the mark and, letting go, draws the ray (not in `read`
 * mode). Dragging at the centre turns it again; buttons turn it over and put
 * it away.
 *
 * Every tool starts on a snap point (named points, ends of segments,
 * intersections). Pointer: drag from the snap point, or tap it and then tap
 * the end; segments snap to 0,5 cm and 1° or end on a snap point, radii snap
 * to 0,5 cm. Keyboard: the sheet is one focusable element (see
 * KEYBOARD_HELP); every step is announced in a live region, and a hidden
 * list names everything on the sheet.
 *
 * Controlled: the caller keeps the `BoardState`; tool and cursor are the
 * board's own. Nothing is animated.
 */
export default function ConstructionBoard({ state, onChange, tools, pointNames = [], label, setSquare = 'full' }: ConstructionBoardProps) {
  const toolList = tools ?? BOARD_TOOLS.filter((t) => t !== 'name' || pointNames.length > 0)
  const [tool, setTool] = useState<BoardTool>(toolList[0] ?? 'ruler')
  const [cursor, setCursor] = useState<BoardCursor>(START_CURSOR)
  const [hover, setHover] = useState<Pt | null>(null)
  const [focused, setFocused] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  // The name the learner picked in the group "Name"; it goes first while it is free.
  const [chosenName, setChosenName] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const ids = useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const radioName = `${ids}-tool`

  const { sheet } = state
  const snaps = useMemo(() => snapPoints(state), [state])
  const marks = useMemo(() => boardMarks(state), [state])
  const namePlaces = useMemo(() => boardNamePlaces(state), [state])
  const freeNames = pointNames.filter((name) => !state.objects.some((o) => o.kind === 'point' && o.name === name))
  const names =
    chosenName && freeNames.includes(chosenName) ? [chosenName, ...pointNames.filter((name) => name !== chosenName)] : pointNames
  const nextName = nextPointName(state, names)
  const activeTool = toolList.includes(tool) ? tool : (toolList[0] ?? 'ruler')

  const draw = (draft: Draft, next: BoardCursor) => {
    const change = applyDraft(state, draft)
    if (change.added) onChange(change.state)
    setAnnouncement(change.message)
    setCursor(next)
  }

  const chooseTool = (next: BoardTool) => {
    setTool(next)
    setCursor((current) => (current.step === 'choose' ? current : { step: 'choose', at: cursorAnchor(current) }))
  }

  // ---- Keyboard

  const onKeyDown = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const key = boardKey(e.key)
    if (!key) return
    const outcome = keyStep(state, snaps, activeTool, cursor, key, names, setSquare)
    if (!outcome) return
    // Handled here, so the card deck does not turn the card and the page does not scroll.
    e.preventDefault()
    if (outcome.draft) draw(outcome.draft, outcome.cursor)
    else {
      setCursor(outcome.cursor)
      setAnnouncement(outcome.message)
    }
  }

  // ---- Pointer

  /** Pointer position in cm and the snap radius in cm; null while the sheet has no size. */
  const pointerAt = (clientX: number, clientY: number): { at: Pt; reach: number } | null => {
    const svg = svgRef.current
    if (!svg) return null
    const box = svg.getBoundingClientRect()
    if (box.width <= 0 || box.height <= 0) return null
    const width = sheet.width * SCALE + 2 * MARGIN
    const height = sheet.height * SCALE + 2 * MARGIN
    const vx = -MARGIN + ((clientX - box.left) / box.width) * width
    const vy = -MARGIN + ((clientY - box.top) / box.height) * height
    const at = { x: vx / SCALE, y: sheet.height - vy / SCALE }
    if (!Number.isFinite(at.x) || !Number.isFinite(at.y)) return null
    return { at, reach: (SNAP_PX * width) / box.width / SCALE }
  }

  const onPointerDown = (e: PointerEvent<SVGSVGElement>) => {
    if (e.button !== 0) return
    const hit = pointerAt(e.clientX, e.clientY)
    if (!hit) return
    e.preventDefault()
    const el = e.currentTarget
    el.focus()
    setHover(null)
    if (cursor.step === 'align' || cursor.step === 'placed') {
      const zone = squareZone(cursor.center, cursor.rotation, hit.at, hit.reach)
      if (zone === 'center' || cursor.step === 'align') {
        // Turn it: the middle line follows the pointer.
        setCursor({ step: 'align', center: cursor.center, rotation: cursor.rotation })
      } else if (zone === 'scale') {
        setCursor(aimCursor(cursor, hit.at, state, snaps, hit.reach))
      } else {
        const snap = nearestSnap(snaps, hit.at, hit.reach)
        if (!snap) {
          setAnnouncement(SQUARE_MISSED_TEXT)
          return
        }
        const moved = startCursor('set-square', snap.at, state, snaps)
        if (moved) {
          setCursor(moved)
          setAnnouncement(cursorText(state, snaps, moved))
        }
      }
      gesture.current = { pointerId: e.pointerId, origin: hit.at, moved: false, second: true }
      if (typeof el.setPointerCapture === 'function') el.setPointerCapture(e.pointerId)
      return
    }
    if (cursor.step === 'choose') {
      const snap = nearestSnap(snaps, hit.at, hit.reach)
      if (!snap) {
        setAnnouncement(MISSED_TEXT)
        return
      }
      if (activeTool === 'name') {
        const draft = nameDraft(state, snap.at, names)
        if (typeof draft === 'string') {
          setAnnouncement(draft)
          setCursor({ step: 'choose', at: snap.at })
        } else {
          draw(draft, { step: 'choose', at: snap.at })
        }
        return
      }
      const started = startCursor(activeTool, snap.at, state, snaps)
      if (!started) return
      // With the pointer, the line waits for the second point instead of taking the next one.
      const next: BoardCursor = started.step === 'line' ? { ...started, target: null } : started
      setCursor(next)
      setAnnouncement(cursorText(state, snaps, next))
      gesture.current = { pointerId: e.pointerId, origin: hit.at, moved: false, second: false }
    } else {
      setCursor(aimCursor(cursor, hit.at, state, snaps, hit.reach))
      gesture.current = { pointerId: e.pointerId, origin: hit.at, moved: false, second: true }
    }
    if (typeof el.setPointerCapture === 'function') el.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: PointerEvent<SVGSVGElement>) => {
    const hit = pointerAt(e.clientX, e.clientY)
    if (!hit) return
    const current = gesture.current
    if (current) {
      if (current.pointerId !== e.pointerId) return
      if (!current.moved && distanceBetween(current.origin, hit.at) > TAP_SLACK) gesture.current = { ...current, moved: true }
      setCursor((c) => aimCursor(c, hit.at, state, snaps, hit.reach))
      return
    }
    // Hover (mouse only): show the snap point under the pointer, or aim the second step.
    if (e.pointerType !== 'mouse') return
    if (cursor.step === 'choose') setHover(nearestSnap(snaps, hit.at, hit.reach)?.at ?? null)
    else if (cursor.step === 'placed') {
      // The mark follows the mouse on the side of the scale (a preview); turning needs a press at the centre.
      if (squareZone(cursor.center, cursor.rotation, hit.at, hit.reach) === 'scale') setCursor(aimCursor(cursor, hit.at, state, snaps, hit.reach))
    } else if (cursor.step !== 'align') setCursor(aimCursor(cursor, hit.at, state, snaps, hit.reach))
  }

  const finishGesture = (e: PointerEvent<SVGSVGElement>, commit: boolean) => {
    const current = gesture.current
    if (!current || current.pointerId !== e.pointerId) return
    gesture.current = null
    if (cursor.step === 'align' || cursor.step === 'placed') {
      if (!commit) return
      const hit = pointerAt(e.clientX, e.clientY)
      const aimed = hit && current.moved ? aimCursor(cursor, hit.at, state, snaps, hit.reach) : cursor
      if (aimed.step === 'align') {
        // Letting go (or a tap) lays the set square down.
        const placed = placeSquare(state, aimed.center, aimed.rotation)
        setCursor(placed)
        setAnnouncement(placedText(state, placed.center, placed.rotation, placed.mark))
        return
      }
      if (aimed.step !== 'placed') return
      const final = hit ? aimCursor(aimed, hit.at, state, snaps, hit.reach) : aimed
      if (final.step !== 'placed') return
      if (setSquare === 'read') {
        setCursor(final)
        setAnnouncement(markText(state, final.center, final.rotation, final.mark))
        return
      }
      draw(squareDraft(state, final.center, final.rotation, final.mark), final)
      return
    }
    if (!commit || (!current.moved && !current.second) || cursor.step === 'choose') {
      // A tap on the start: wait for the end (announced with the start already).
      return
    }
    const hit = pointerAt(e.clientX, e.clientY)
    const aimed = hit ? aimCursor(cursor, hit.at, state, snaps, hit.reach) : cursor
    const draft = cursorDraft(aimed, state)
    if (!draft) {
      setCursor(aimed)
      setAnnouncement(aimed.step === 'line' ? 'Tippe auf den zweiten Punkt.' : 'Das passt nicht aufs Blatt.')
      return
    }
    draw(draft, afterDraw(aimed))
  }

  // ---- Buttons

  /** After "Rückgängig" or "Alles löschen" a lying set square stays; other tools start over. */
  const keepSquare = (c: BoardCursor): BoardCursor => (c.step === 'align' || c.step === 'placed' ? c : START_CURSOR)

  const onUndo = () => {
    const change = undoChange(state)
    onChange(change.state)
    setAnnouncement(change.message)
    setCursor(keepSquare)
  }

  const onClear = () => {
    const change = clearChange(state)
    onChange(change.state)
    setAnnouncement(change.message)
    setCursor(keepSquare)
  }

  const onTurnOver = () => {
    if (cursor.step === 'align') {
      const next: BoardCursor = { ...cursor, rotation: normalizeDegrees(cursor.rotation + 180) }
      setCursor(next)
      setAnnouncement(`Umgedreht. ${alignText(state, next.center, next.rotation)}`)
    } else if (cursor.step === 'placed') {
      const next = placeSquare(state, cursor.center, normalizeDegrees(cursor.rotation + 180))
      setCursor(next)
      setAnnouncement(`Umgedreht. ${placedText(state, next.center, next.rotation, next.mark)}`)
    }
  }

  const onPutAway = () => {
    setCursor({ step: 'choose', at: cursorAnchor(cursor) })
    setAnnouncement(PUT_AWAY_TEXT)
  }

  // ---- Drawing

  const view = (p: Pt) => toView(p, sheet)
  const width = sheet.width * SCALE
  const height = sheet.height * SCALE
  const clipId = `${ids}-sheet`
  const helpId = `${ids}-help`
  const square = cursor.step === 'align' || cursor.step === 'placed' ? cursor : null
  // The set square previews its ray only where it may draw; the other tools always.
  const draft = cursor.step === 'placed' && setSquare === 'read' ? null : cursorDraft(cursor, state)
  const anchor = cursorAnchor(cursor)
  const scaleCrossings = cursor.step === 'placed' ? crossings(legsAt(state, cursor.center), cursor.rotation) : []
  const target = cursor.step === 'ruler' || cursor.step === 'line' ? cursor.target : null
  const valueText = previewLabel(cursor)
  const valueAt = previewPosition(cursor, sheet)
  const nothingDrawn = drawnObjects(state).length === 0

  return (
    <div className="board">
      <fieldset className="board-tools">
        <legend>Werkzeug</legend>
        {toolList.map((t) => (
          <label key={t} className="board-tool">
            <input type="radio" name={radioName} value={t} checked={activeTool === t} onChange={() => chooseTool(t)} />
            <span>{TOOL_LABELS[t]}</span>
          </label>
        ))}
      </fieldset>

      {activeTool === 'name' && freeNames.length > 1 && (
        <fieldset className="board-tools board-names">
          <legend>Name</legend>
          {freeNames.map((name) => (
            <label key={name} className="board-tool">
              <input
                type="radio"
                name={`${ids}-name`}
                value={name}
                checked={nextName === name}
                onChange={() => setChosenName(name)}
              />
              <span>{name}</span>
            </label>
          ))}
        </fieldset>
      )}

      <p className="board-hint">{stepHint(activeTool, cursor, nextName, setSquare)}</p>

      <svg
        ref={svgRef}
        className="board-svg"
        viewBox={`${-MARGIN} ${-MARGIN} ${width + 2 * MARGIN} ${height + 2 * MARGIN}`}
        role="application"
        aria-roledescription="Konstruktionsbrett"
        aria-label={boardDescription(sheet, label)}
        aria-describedby={helpId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(e) => finishGesture(e, true)}
        onPointerCancel={(e) => finishGesture(e, false)}
        onLostPointerCapture={(e) => finishGesture(e, false)}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <clipPath id={clipId}>
            <rect x={0} y={0} width={width} height={height} />
          </clipPath>
        </defs>
        <rect className="board-sheet" x={0} y={0} width={width} height={height} />
        <g className="board-grid" aria-hidden="true">
          {gridValues(sheet.width).map((x) => (
            <line key={`x${x}`} x1={x * SCALE} y1={0} x2={x * SCALE} y2={height} />
          ))}
          {gridValues(sheet.height).map((y) => (
            <line key={`y${y}`} x1={0} y1={y * SCALE} x2={width} y2={y * SCALE} />
          ))}
        </g>

        <g clipPath={`url(#${clipId})`} aria-hidden="true">
          {marks.marks.map((mark) => (
            <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="sector" />
          ))}
          {state.objects.map((object) => (
            <ObjectShape key={object.id} object={object} sheet={sheet} />
          ))}
          {marks.ticks.map(([p, q], i) => (
            <LineShape key={`tick-${i}`} className="angle-tick" ends={[p, q]} sheet={sheet} />
          ))}
          {marks.marks.map((mark) => (
            <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="arc" />
          ))}
          {draft && draft.kind !== 'point' && <DraftShape draft={draft} sheet={sheet} />}
          {square && (
            <SetSquareShape
              center={square.center}
              rotation={square.rotation}
              mark={square.step === 'placed' ? square.mark : null}
              toView={view}
            />
          )}
        </g>

        <g aria-hidden="true">
          {snaps.map((snap) =>
            snap.origin.kind === 'named' ? null : (
              <g key={`${snap.at.x},${snap.at.y}`} className="board-snap" transform={`translate(${view(snap.at).x} ${view(snap.at).y})`}>
                <line x1={-4} y1={-4} x2={4} y2={4} />
                <line x1={-4} y1={4} x2={4} y2={-4} />
              </g>
            ),
          )}
          {marks.marks.map((mark) => (
            <AngleMarkDrawing key={mark.id} mark={mark} toView={view} part="label" />
          ))}
          {state.objects.map((object) =>
            object.kind === 'point' ? (
              <NamedPoint
                key={object.id}
                name={object.name}
                at={object.at}
                place={namePlaces.get(object.id) ?? boardNameOffset(object.at, sheet)}
                sheet={sheet}
              />
            ) : null,
          )}
          {hover && cursor.step === 'choose' && <circle className="board-hover" r={9} {...circleAt(view(hover))} />}
          {anchor && (focused || cursor.step !== 'choose') && <circle className="board-cursor" r={9} {...circleAt(view(anchor))} />}
          {target && <circle className="board-cursor" r={9} {...circleAt(view(target))} />}
          {valueText && valueAt && (
            <text className="board-value" x={view(valueAt).x} y={view(valueAt).y} textAnchor="middle" dominantBaseline="central">
              {valueText}
            </text>
          )}
        </g>
      </svg>
      <p id={helpId} hidden>
        {KEYBOARD_HELP}
      </p>

      {cursor.step === 'placed' && <SetSquareLens focus={cursor.mark} crossings={scaleCrossings} />}

      {square && (
        <div className="practice-actions board-square-actions">
          <button type="button" className="btn btn-secondary" onClick={onTurnOver}>
            Umdrehen
          </button>
          <button type="button" className="btn btn-secondary" onClick={onPutAway}>
            Weglegen
          </button>
        </div>
      )}

      <div className="practice-actions">
        <button
          type="button"
          className="btn btn-secondary"
          aria-disabled={!canUndo(state) || undefined}
          onClick={canUndo(state) ? onUndo : undefined}
        >
          Rückgängig
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          aria-disabled={nothingDrawn || undefined}
          onClick={nothingDrawn ? undefined : onClear}
        >
          Alles löschen
        </button>
      </div>

      <ul className="visually-hidden" aria-label="Auf dem Blatt">
        {state.objects.map((object) => (
          <li key={object.id}>
            {objectText(state, object)}
            {object.given && object.kind !== 'angle' && object.kind !== 'equal' ? ' (gegeben)' : ''}
          </li>
        ))}
      </ul>
      <p className="visually-hidden" aria-live="polite">
        {announcement}
      </p>
    </div>
  )
}

function circleAt(p: { x: number; y: number }): { cx: number; cy: number } {
  return { cx: p.x, cy: p.y }
}

/** Where the value of the preview stands: beyond the end of the segment, or at the top right of the circle, inside the sheet. */
function previewPosition(cursor: BoardCursor, sheet: Sheet): Pt | null {
  let at: Pt | null = null
  if (cursor.step === 'ruler') {
    const end = rulerEnd(cursor)
    if (end) at = { x: (cursor.start.x + end.x) / 2, y: (cursor.start.y + end.y) / 2 + 0.6 }
  } else if (cursor.step === 'compass') {
    at = polarPoint(cursor.center, cursor.radius, 45)
  }
  if (!at) return null
  return { x: Math.min(sheet.width - 1.2, Math.max(1.2, at.x)), y: Math.min(sheet.height - 0.4, Math.max(0.4, at.y)) }
}

function NamedPoint({ name, at, place, sheet }: { name: string; at: Pt; place: BoardNamePlace; sheet: Sheet }) {
  const p = toView(at, sheet)
  // Name to the upper right unless a line or an angle mark is there (see boardNamePlaces).
  const { dx, dy, anchor } = place
  return (
    <g className="board-point" transform={`translate(${p.x} ${p.y})`}>
      <circle r={3.5} />
      <text x={dx} y={dy} textAnchor={anchor} dominantBaseline="central">
        {name}
      </text>
    </g>
  )
}

function ObjectShape({ object, sheet }: { object: BoardObject; sheet: Sheet }) {
  const given = object.given ? ' is-given' : ''
  switch (object.kind) {
    case 'point':
    case 'angle':
    case 'equal':
      return null
    case 'segment':
      return <LineShape className={`board-segment${given}`} ends={[object.from, object.to]} sheet={sheet} />
    case 'line': {
      const ends = clipLineToSheet(object.through[0], object.through[1], sheet)
      return ends ? <LineShape className={`board-line${given}`} ends={ends} sheet={sheet} /> : null
    }
    case 'ray': {
      const ends = clipRayToSheet(object.origin, object.direction, sheet)
      return ends ? <LineShape className={`board-line${given}`} ends={ends} sheet={sheet} /> : null
    }
    case 'circle': {
      const c = toView(object.center, sheet)
      return <circle className={`board-circle${given}`} cx={c.x} cy={c.y} r={object.radius * SCALE} />
    }
  }
}

function DraftShape({ draft, sheet }: { draft: Exclude<Draft, { kind: 'point' }>; sheet: Sheet }) {
  switch (draft.kind) {
    case 'segment':
      return <LineShape className="board-preview" ends={[draft.from, draft.to]} sheet={sheet} />
    case 'line': {
      const ends = samePoint(draft.through[0], draft.through[1]) ? null : clipLineToSheet(draft.through[0], draft.through[1], sheet)
      return ends ? <LineShape className="board-preview" ends={ends} sheet={sheet} /> : null
    }
    case 'ray': {
      const ends = clipRayToSheet(draft.origin, draft.direction, sheet)
      return ends ? <LineShape className="board-preview" ends={ends} sheet={sheet} /> : null
    }
    case 'circle': {
      const c = toView(draft.center, sheet)
      return <circle className="board-preview" cx={c.x} cy={c.y} r={draft.radius * SCALE} />
    }
  }
}

function LineShape({ className, ends, sheet }: { className: string; ends: readonly [Pt, Pt]; sheet: Sheet }) {
  const a = toView(ends[0], sheet)
  const b = toView(ends[1], sheet)
  return <line className={className} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
}
