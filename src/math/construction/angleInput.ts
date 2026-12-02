import type { Expr, Span } from '../ast'
import { parseAt } from '../equations/equation'
import { TermError } from '../errors'
import { MAX_INPUT_LENGTH } from '../parser'
import type { AngleName } from './types'

export const ANGLE_NAMES: readonly AngleName[] = ['α', 'β', 'γ', 'δ']

export function isAngleName(name: string): name is AngleName {
  return (ANGLE_NAMES as readonly string[]).includes(name)
}

/** Greek capitals typed with a Greek keyboard or autocapitalised. */
const CAPITALS: Readonly<Record<string, AngleName>> = { Α: 'α', Β: 'β', Γ: 'γ', Δ: 'δ' }

/** Written-out names, typed on keyboards without Greek letters. */
const ALIASES: Readonly<Record<string, AngleName>> = { alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ' }
const ALIAS_PATTERN = /alpha|beta|gamma|delta/gi

/**
 * The term parser only knows the letters a–z. Angle names are handed to it as
 * these placeholders; the letters themselves are rejected before (one
 * character each, so positions stay the same).
 */
const PLACEHOLDER: Readonly<Record<AngleName, string>> = { α: 'a', β: 'b', γ: 'c', δ: 'd' }
const FROM_PLACEHOLDER: Readonly<Record<string, AngleName>> = { a: 'α', b: 'β', c: 'γ', d: 'δ' }

/** Degree sign and its look-alikes (ordinal indicator, ring above). */
const DEGREE_SIGNS = new Set(['°', 'º', '˚'])

const LATIN_MESSAGE = 'Winkel heißen α, β, γ und δ. Nutze die Tasten oder schreibe alpha, beta, gamma, delta.'
const DEGREE_MESSAGE = 'Das Gradzeichen ° gehört direkt hinter eine Zahl, z. B. 50°.'

/** The angle a parsed variable stands for (see PLACEHOLDER). */
export function angleOfVariable(name: string): AngleName | undefined {
  return FROM_PLACEHOLDER[name]
}

/**
 * The internal letter that stands for an angle in parsed expressions, e.g.
 * `a` for α. Needed to insert the values of known angles.
 */
export function variableOfAngle(name: AngleName): string {
  return PLACEHOLDER[name]
}

/**
 * Turns angle input into term syntax of the same length, so that positions
 * of errors and spans refer to the input as typed:
 * - `alpha`, `beta`, `gamma`, `delta` (any case) become α, β, γ, δ
 * - Greek capitals Α, Β, Γ, Δ become α, β, γ, δ
 * - α, β, γ, δ become the placeholders a, b, c, d
 * - a degree sign after a number becomes a space (degrees need not be typed)
 *
 * @throws TermError `latin-letter` for a Latin letter, `unknown-letter` for
 * another Greek letter, `misplaced-degree` for ° that does not follow a number.
 */
export function normalizeAngleInput(input: string): string {
  const named = input.replace(ALIAS_PATTERN, (word) => {
    const letter = ALIASES[word.toLowerCase()]
    return letter === undefined ? word : letter + ' '.repeat(word.length - 1)
  })
  let out = ''
  for (let i = 0; i < named.length; i++) {
    const typed = named.charAt(i)
    const ch = CAPITALS[typed] ?? typed
    if (isAngleName(ch)) {
      out += PLACEHOLDER[ch]
      continue
    }
    if (/[a-zA-Z]/.test(ch)) throw new TermError('latin-letter', LATIN_MESSAGE, i)
    if (/[Ͱ-Ͽ]/.test(ch)) {
      throw new TermError('unknown-letter', `In dieser Aufgabe gibt es keinen Winkel „${ch}“.`, i)
    }
    if (DEGREE_SIGNS.has(ch)) {
      let j = i - 1
      while (j >= 0 && /\s/.test(named.charAt(j))) j--
      if (j < 0 || !/[0-9]/.test(named.charAt(j))) throw new TermError('misplaced-degree', DEGREE_MESSAGE, i)
      out += ' '
      continue
    }
    out += ch
  }
  return out
}

/** One term of an angle calculation with its position in the input. */
export interface AngleChainTerm {
  /** Parsed term; angles appear as their placeholders (see `angleOfVariable`). */
  expr: Expr
  span: Span
}

/** An angle calculation as typed, e.g. `γ = 180° − α − β = 180° − 50° − 60° = 70°`. */
export interface ParsedAngleChain {
  /** The angle in front of the first `=`; undefined if the input starts with a term. */
  quantity: { name: AngleName; span: Span } | undefined
  /** The terms after the quantity, in order; the last one is the result. */
  terms: readonly AngleChainTerm[]
}

function trimmedSpan(input: string, start: number, end: number): Span {
  let from = start
  let to = end
  while (from < to && /\s/.test(input.charAt(from))) from++
  while (to > from && /\s/.test(input.charAt(to - 1))) to--
  return { start: from, end: to }
}

/**
 * Parses an angle calculation such as `γ = 180° − α − β = 180° − 50° − 60° = 70°`,
 * a single value such as `47°` or `α = 47°`. A single angle name in front of
 * the first `=` is the quantity. Terms use the term syntax with α–δ as
 * variables; ° after numbers is optional.
 *
 * @throws TermError with a German message and the position of the problem.
 */
export function parseAngleChain(input: string): ParsedAngleChain {
  if (input.trim() === '') {
    throw new TermError('empty', 'Bitte gib deine Rechnung ein, z. B. γ = 180° − α − β = 180° − 50° − 60° = 70°.', 0, 0)
  }
  if (input.length > MAX_INPUT_LENGTH) {
    throw new TermError(
      'too-long',
      `Die Rechnung ist zu lang (höchstens ${MAX_INPUT_LENGTH} Zeichen).`,
      0,
      input.length,
    )
  }
  const source = normalizeAngleInput(input)
  const pieces: { start: number; end: number }[] = []
  for (let from = 0; ; ) {
    const next = source.indexOf('=', from)
    pieces.push({ start: from, end: next < 0 ? source.length : next })
    if (next < 0) break
    from = next + 1
  }

  let quantity: ParsedAngleChain['quantity']
  const head = pieces[0]
  if (head && pieces.length > 1) {
    const name = angleOfVariable(source.slice(head.start, head.end).trim())
    if (name) quantity = { name, span: trimmedSpan(input, head.start, head.end) }
  }

  const terms: AngleChainTerm[] = []
  pieces.forEach((piece, i) => {
    if (i === 0 && quantity) return
    const text = source.slice(piece.start, piece.end)
    if (text.trim() === '') {
      if (i === 0) throw new TermError('missing-operand', 'Vor dem Gleichheitszeichen fehlt etwas.', piece.end)
      throw new TermError('missing-operand', 'Nach dem Gleichheitszeichen fehlt ein Term.', piece.start - 1)
    }
    terms.push({ expr: parseAt(text, piece.start), span: trimmedSpan(input, piece.start, piece.end) })
  })
  return { quantity, terms }
}
