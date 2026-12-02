import { distanceBetween, directionOf, samePoint, type Pt } from '../math'
import { nameAt, type BoardObject, type BoardState, type RejectReason, type Sheet } from './board'
import type { BoardCursor, BoardTool } from './cursor'
import { alignText, markText, type SetSquareMode } from './setSquare'
import type { SnapPoint } from './snap'

/** `6,5`; values off the 0,5 raster with one decimal (`4,3`). */
function decimal(value: number): string {
  const half = Math.round(value * 2) / 2
  const shown = Math.abs(value - half) < 1e-6 ? half : Math.round(value * 10) / 10
  return String(shown + 0).replace('.', ',')
}

/** `6,5 cm` (off the raster rounded to 0,1 cm). */
export function lengthText(cm: number): string {
  return `${decimal(cm)} cm`
}

/** `30°` (off the raster rounded to 0,1°). */
export function directionText(degrees: number): string {
  const whole = Math.round(degrees)
  const shown = Math.abs(degrees - whole) < 1e-6 ? whole : Math.round(degrees * 10) / 10
  return `${String((shown % 360) + 0).replace('.', ',')}°`
}

/** Names of the tools for the radio group. */
export const TOOL_LABELS: Readonly<Record<BoardTool, string>> = {
  ruler: 'Lineal',
  line: 'Gerade',
  compass: 'Zirkel',
  'set-square': 'Geodreieck',
  name: 'Punkt benennen',
}

/** Short name of a curve for snap points: `Kreis um A (5 cm)`, `Strecke AB`, `Strecke von A (6 cm)`, `Gerade durch P und Q`. */
export function curveShort(state: BoardState, object: BoardObject): string {
  switch (object.kind) {
    case 'point':
      return `Punkt ${object.name}`
    case 'segment': {
      const ends = [nameAt(state, object.from), nameAt(state, object.to)].filter((n): n is string => n !== undefined)
      const length = lengthText(distanceBetween(object.from, object.to))
      if (ends.length === 2) return `Strecke ${ends.join('')}`
      return ends[0] ? `Strecke von ${ends[0]} (${length})` : `Strecke (${length})`
    }
    case 'line': {
      const names = object.through.map((p) => nameAt(state, p)).filter((n): n is string => n !== undefined)
      return names.length > 0 ? `Gerade durch ${names.join(' und ')}` : 'Gerade'
    }
    case 'ray': {
      const name = nameAt(state, object.origin)
      return name ? `Strahl von ${name}` : 'Strahl'
    }
    case 'circle': {
      const name = nameAt(state, object.center)
      return name ? `Kreis um ${name} (${lengthText(object.radius)})` : `Kreis (${lengthText(object.radius)})`
    }
    case 'angle':
    case 'equal':
      return objectText(state, object)
  }
}

/** `AB`, else `eine Strecke`. */
function segmentNames(state: BoardState, [p, q]: readonly [Pt, Pt]): string {
  const a = nameAt(state, p)
  const b = nameAt(state, q)
  return a && b ? `${a}${b}` : 'eine Strecke'
}

/** "a, b und c" */
function joinList(parts: readonly string[]): string {
  if (parts.length <= 1) return parts.join('')
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`
}

/** Full description of an object, e.g. `Strecke AB, 6 cm` or `Kreis um A mit r = 5 cm`. */
export function objectText(state: BoardState, object: BoardObject): string {
  switch (object.kind) {
    case 'point':
      return `Punkt ${object.name}`
    case 'segment': {
      const ends = [nameAt(state, object.from), nameAt(state, object.to)].filter((n): n is string => n !== undefined)
      const length = lengthText(distanceBetween(object.from, object.to))
      if (ends.length === 2) return `Strecke ${ends.join('')}, ${length}`
      return ends[0] ? `Strecke von ${ends[0]}, ${length}` : `Strecke, ${length}`
    }
    case 'line':
      return curveShort(state, object)
    case 'ray':
      return `${curveShort(state, object)}, Richtung ${directionText(object.direction)}`
    case 'circle': {
      const name = nameAt(state, object.center)
      return `${name ? `Kreis um ${name}` : 'Kreis'} mit r = ${lengthText(object.radius)}`
    }
    case 'angle': {
      const name = nameAt(state, object.at)
      const where = name ? ` bei ${name}` : ''
      if (object.tone === 'drawn') return `Winkelbogen${where}`
      const angle = `Winkel${object.name ? ` ${object.name}` : ''}${where}`
      if (object.tone === 'unknown') return `${angle} (gesucht)`
      return object.value !== undefined ? `${angle}, ${object.value}°` : angle
    }
    case 'equal':
      return `${joinList(object.segments.map((s) => segmentNames(state, s)))} gleich lang markiert`
  }
}

function objectById(state: BoardState, id: string): BoardObject | undefined {
  return state.objects.find((o) => o.id === id)
}

/**
 * A snap point for announcements: its name, `Ende der Strecke von A (6 cm)`,
 * or `Schnittpunkt von Kreis um A (5 cm) und Kreis um B (4 cm), oben`.
 */
export function snapText(state: BoardState, snap: SnapPoint): string {
  const { origin } = snap
  switch (origin.kind) {
    case 'named':
      return origin.name
    case 'end': {
      const segment = objectById(state, origin.segment)
      const what = segment ? curveShort(state, segment) : 'Strecke'
      return `${origin.which === 'to' ? 'Ende' : 'Anfang'} der ${what}`
    }
    case 'intersection': {
      const [a, b] = origin.curves.map((id) => objectById(state, id))
      const names = a && b ? `${curveShort(state, a)} und ${curveShort(state, b)}` : 'zwei Linien'
      return `Schnittpunkt von ${names}${origin.side ? `, ${origin.side}` : ''}`
    }
  }
}

/** A point for announcements: its name, else what makes it a snap point, else "dem gewählten Punkt". */
function pointText(state: BoardState, snaps: readonly SnapPoint[], p: Pt): string {
  const name = nameAt(state, p)
  if (name) return name
  const snap = snaps.find((s) => samePoint(s.at, p))
  return snap ? snapText(state, snap) : 'dem gewählten Punkt'
}

/**
 * The tool's current state, e.g. `Strecke von A: 6 cm, Richtung 30°`,
 * `Strecke von A bis B: 6 cm`, `Gerade durch A und B`, `Kreis um A: r = 5 cm`.
 */
export function cursorText(state: BoardState, snaps: readonly SnapPoint[], cursor: BoardCursor): string {
  switch (cursor.step) {
    case 'choose':
      return cursor.at ? pointText(state, snaps, cursor.at) : 'Kein Punkt gewählt.'
    case 'ruler': {
      const from = pointText(state, snaps, cursor.start)
      if (cursor.target) {
        const length = distanceBetween(cursor.start, cursor.target)
        const direction = directionOf(cursor.start, cursor.target)
        return `Strecke von ${from} bis ${pointText(state, snaps, cursor.target)}: ${lengthText(length)}, Richtung ${directionText(direction)}`
      }
      if (cursor.length === 0) return `Strecke von ${from}: Richtung ${directionText(cursor.direction)}, kein Platz`
      return `Strecke von ${from}: ${lengthText(cursor.length)}, Richtung ${directionText(cursor.direction)}`
    }
    case 'line': {
      const from = pointText(state, snaps, cursor.start)
      return cursor.target ? `Gerade durch ${from} und ${pointText(state, snaps, cursor.target)}` : `Gerade durch ${from}`
    }
    case 'compass':
      return `Kreis um ${pointText(state, snaps, cursor.center)}: r = ${lengthText(cursor.radius)}`
    case 'align':
      return alignText(state, cursor.center, cursor.rotation)
    case 'placed':
      return markText(state, cursor.center, cursor.rotation, cursor.mark)
  }
}

/** Short value next to the preview on the sheet: `6,5 cm · 30°` or `r = 4 cm`. */
export function previewLabel(cursor: BoardCursor): string | null {
  switch (cursor.step) {
    case 'ruler':
      if (cursor.target) return lengthText(distanceBetween(cursor.start, cursor.target))
      return cursor.length > 0 ? `${lengthText(cursor.length)} · ${directionText(cursor.direction)}` : null
    case 'compass':
      return `r = ${lengthText(cursor.radius)}`
    default:
      return null
  }
}

/** After drawing: `Kreis um A mit r = 5 cm gezeichnet. 2 neue Schnittpunkte.` or `Punkt C benannt.` */
export function addedText(state: BoardState, object: BoardObject, newIntersections: number): string {
  if (object.kind === 'point') return `Punkt ${object.name} benannt.`
  const count =
    newIntersections === 0 ? '' : newIntersections === 1 ? ' 1 neuer Schnittpunkt.' : ` ${newIntersections} neue Schnittpunkte.`
  return `${objectText(state, object)} gezeichnet.${count}`
}

export function rejectText(reason: RejectReason): string {
  switch (reason) {
    case 'degenerate':
      return 'Das ist keine Linie: Anfang und Ende sind derselbe Punkt.'
    case 'off-sheet':
      return 'Das passt nicht aufs Blatt.'
    case 'duplicate':
      return 'Das ist schon gezeichnet.'
    case 'name-taken':
      return 'Diesen Namen gibt es schon.'
    case 'point-named':
      return 'Der Punkt hat schon einen Namen.'
  }
}

/** After "Rückgängig": what disappeared, or that a cleared drawing is back. */
export function undoText(state: BoardState, removed: readonly BoardObject[], restored: number): string {
  if (removed.length > 0) return `Rückgängig: ${removed.map((o) => objectText(state, o)).join(', ')} entfernt.`
  return restored > 0 ? 'Rückgängig: Die Zeichnung ist wieder da.' : 'Nichts rückgängig zu machen.'
}

export const CLEARED_TEXT = 'Alles gelöscht. Die gegebene Figur bleibt.'

/** Accessible name of the sheet, e.g. `SSS. Konstruktionsblatt, 12 mal 10 cm, Karopapier mit 0,5-cm-Kästchen`. */
export function boardDescription(sheet: Sheet, label?: string): string {
  const text = `Konstruktionsblatt, ${decimal(sheet.width)} mal ${decimal(sheet.height)} cm, Karopapier mit 0,5-cm-Kästchen`
  return label ? `${label}. ${text}` : text
}

function chooseHint(tool: BoardTool, nextName: string | undefined): string {
  switch (tool) {
    case 'ruler':
      return 'Lineal: Tippe auf den Punkt, an dem die Strecke beginnt, oder ziehe von dort.'
    case 'line':
      return 'Gerade: Tippe auf den ersten Punkt, durch den die Gerade geht.'
    case 'compass':
      return 'Zirkel: Tippe auf den Punkt, in den du den Zirkel einstichst, oder ziehe von dort.'
    case 'set-square':
      return 'Geodreieck: Tippe auf den Scheitel, dort liegt dann die Mitte. Ziehen dreht das Geodreieck.'
    case 'name':
      return nextName ? `Punkt benennen: Tippe auf einen Schnittpunkt; er heißt dann ${nextName}.` : 'Alle Namen sind vergeben.'
  }
}

/** Visible hint for the current step; `mode` says whether the set square may draw. */
export function stepHint(tool: BoardTool, cursor: BoardCursor, nextName: string | undefined, mode: SetSquareMode = 'full'): string {
  switch (cursor.step) {
    case 'choose':
      return chooseHint(tool, nextName)
    case 'ruler':
      return 'Tippe auf das Ende oder ziehe dorthin. Die Strecke rastet auf 0,5 cm und 1° ein oder endet genau auf einem Punkt.'
    case 'line':
      return 'Tippe auf den zweiten Punkt.'
    case 'compass':
      return 'Tippe oder ziehe, bis der Radius stimmt. Er rastet auf 0,5 cm ein.'
    case 'align':
      return 'Ziehe, um das Geodreieck zu drehen. Die Nullkante rastet auf Linien ein. Loslassen legt es hin.'
    case 'placed':
      return mode === 'read'
        ? 'Lies die Gradzahl an der Lupe ab. Ziehe an der Mitte, um zu drehen.'
        : 'Lies an der Lupe ab. Zum Antragen tippe auf die Skala oder ziehe dorthin; ziehe an der Mitte, um zu drehen.'
  }
}

/** Keyboard help, linked to the sheet with aria-describedby. */
export const KEYBOARD_HELP =
  'Pfeiltasten wählen einen Punkt oder Schnittpunkt, Pos1 und Ende den ersten und letzten, Enter nimmt ihn. ' +
  'Lineal: Pfeil hoch und runter ändern die Länge um 0,5 cm, Pfeil rechts und links die Richtung um 1 Grad, ' +
  'Bild auf und Bild ab um 10 Grad; Pos1 und Ende legen das Ende auf einen Punkt. ' +
  'Gerade: Pfeiltasten wählen den zweiten Punkt. ' +
  'Zirkel: Pfeiltasten ändern den Radius um 0,5 cm, Bild auf und Bild ab um 1 cm. ' +
  'Geodreieck: Enter legt die Mitte auf den Punkt; Pfeil rechts und links drehen um 1 Grad, Bild auf und Bild ab um 10 Grad, ' +
  'Pos1 und Ende legen die Nullkante auf eine Linie, Pfeil hoch und runter drehen es um; Enter legt es hin. ' +
  'Dann verschieben Pfeil rechts und links die Markierung um 1 Grad, Bild auf und Bild ab um 10 Grad, ' +
  'Pos1 und Ende auf eine Linie, die die Skala kreuzt; Enter trägt den Winkel an, Escape dreht wieder. ' +
  'Enter zeichnet, Escape bricht ab.'
