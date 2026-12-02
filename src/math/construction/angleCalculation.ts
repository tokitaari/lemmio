import { unwrapGroups, type Expr, type Span } from '../ast'
import { TermError, type TermErrorInfo } from '../errors'
import { formHint, type FormHint, type FormHintCode } from '../form'
import { attempt } from '../geometry/attempt'
import { resultForm } from '../geometry/calculation'
import { insertMeasures, variableNodes } from '../geometry/formulas'
import type { Letter, Measures } from '../geometry/types'
import { toPolynomial } from '../normalize'
import { Rational } from '../rational'
import { angleOfVariable, parseAngleChain, variableOfAngle, type ParsedAngleChain } from './angleInput'
import type { AngleCalculationKey, AngleName } from './types'

/**
 * A term of a worked angle calculation, built in code: degrees, angle names,
 * sums with signs, `2 · α` and `(180° − γ) : 2`.
 */
export type AngleTerm =
  | { type: 'degrees'; value: number }
  | { type: 'angle'; name: AngleName }
  | { type: 'sum'; parts: readonly { minus: boolean; term: AngleTerm }[] }
  | { type: 'times'; factor: number; term: AngleTerm }
  | { type: 'divided'; term: AngleTerm; divisor: number }

export function degreesTerm(value: number): AngleTerm {
  return { type: 'degrees', value }
}

export function angleTerm(name: AngleName): AngleTerm {
  return { type: 'angle', name }
}

/** `first − second − …`, e.g. `180° − α − β`. */
export function differenceTerm(first: AngleTerm, ...rest: AngleTerm[]): AngleTerm {
  return { type: 'sum', parts: [{ minus: false, term: first }, ...rest.map((term) => ({ minus: true, term }))] }
}

export function sumTerm(...terms: AngleTerm[]): AngleTerm {
  return { type: 'sum', parts: terms.map((term) => ({ minus: false, term })) }
}

export function timesTerm(factor: number, term: AngleTerm): AngleTerm {
  return { type: 'times', factor, term }
}

export function dividedTerm(term: AngleTerm, divisor: number): AngleTerm {
  return { type: 'divided', term, divisor }
}

const LATEX_NAMES: Readonly<Record<AngleName, string>> = { α: '\\alpha', β: '\\beta', γ: '\\gamma', δ: '\\delta' }

export function angleNameToLatex(name: AngleName): string {
  return LATEX_NAMES[name]
}

/** `50°` */
export function degreesText(value: number): string {
  return `${value}°`
}

/** `50^\circ` */
export function degreesLatex(value: number): string {
  return `${value}^\\circ`
}

interface Style {
  degrees(value: number): string
  name(name: AngleName): string
  minus: string
  plus: string
  times: string
  divided: string
}

const TEXT_STYLE: Style = {
  degrees: degreesText,
  name: (name) => name,
  minus: ' − ',
  plus: ' + ',
  times: ' · ',
  divided: ' : ',
}

const LATEX_STYLE: Style = {
  degrees: degreesLatex,
  name: angleNameToLatex,
  minus: ' - ',
  plus: ' + ',
  times: ' \\cdot ',
  divided: ' : ',
}

function render(term: AngleTerm, style: Style, bracketSums: boolean): string {
  switch (term.type) {
    case 'degrees':
      return style.degrees(term.value)
    case 'angle':
      return style.name(term.name)
    case 'sum': {
      const body = term.parts
        .map((part, i) => {
          const inner = render(part.term, style, true)
          if (i === 0) return part.minus ? `${style.minus.trim()}${inner}` : inner
          return (part.minus ? style.minus : style.plus) + inner
        })
        .join('')
      return bracketSums ? `(${body})` : body
    }
    case 'times':
      return `${term.factor}${style.times}${render(term.term, style, true)}`
    case 'divided':
      return `${render(term.term, style, true)}${style.divided}${term.divisor}`
  }
}

export function angleTermToText(term: AngleTerm): string {
  return render(term, TEXT_STYLE, false)
}

export function angleTermToLatex(term: AngleTerm): string {
  return render(term, LATEX_STYLE, false)
}

/**
 * Value of a term in degrees.
 *
 * @throws RangeError if an angle of the term has no value.
 */
export function evaluateAngleTerm(term: AngleTerm, values: Readonly<Partial<Record<AngleName, number>>>): number {
  switch (term.type) {
    case 'degrees':
      return term.value
    case 'angle': {
      const value = values[term.name]
      if (value === undefined) throw new RangeError(`Missing value for ${term.name}`)
      return value
    }
    case 'sum':
      return term.parts.reduce((sum, part) => sum + (part.minus ? -1 : 1) * evaluateAngleTerm(part.term, values), 0)
    case 'times':
      return term.factor * evaluateAngleTerm(term.term, values)
    case 'divided':
      return evaluateAngleTerm(term.term, values) / term.divisor
  }
}

/** Replaces the angles of a term by their values, e.g. `180° − α − β` → `180° − 50° − 60°`. */
export function insertAngles(term: AngleTerm, values: Readonly<Partial<Record<AngleName, number>>>): AngleTerm {
  switch (term.type) {
    case 'degrees':
      return term
    case 'angle': {
      const value = values[term.name]
      return value === undefined ? term : degreesTerm(value)
    }
    case 'sum':
      return { ...term, parts: term.parts.map((part) => ({ ...part, term: insertAngles(part.term, values) })) }
    case 'times':
      return { ...term, term: insertAngles(term.term, values) }
    case 'divided':
      return { ...term, term: insertAngles(term.term, values) }
  }
}

/** `γ = 180° − α − β = 180° − 50° − 60° = 70°`; can be read back with `parseAngleChain`. */
export function angleChainToText(unknown: AngleName, chain: readonly AngleTerm[]): string {
  return [unknown, ...chain.map(angleTermToText)].join(' = ')
}

export function angleChainToLatex(unknown: AngleName, chain: readonly AngleTerm[]): string {
  return [angleNameToLatex(unknown), ...chain.map(angleTermToLatex)].join(' = ')
}

/** The known angles as lengths of the placeholder letters, for `insertMeasures`. */
function placeholderMeasures(given: Readonly<Partial<Record<AngleName, number>>>): Measures {
  const measures: Partial<Record<Letter, Rational>> = {}
  for (const [name, value] of Object.entries(given) as [AngleName, number | undefined][]) {
    if (value === undefined) continue
    measures[variableOfAngle(name) as Letter] = Rational.of(value)
  }
  return measures
}

/**
 * Values of the terms in degrees with the known angles inserted.
 *
 * @throws TermError `unknown-letter` for an angle that is not given (the
 * angle asked for gets its own message) and for a division by 0.
 */
export function angleChainValues(parsed: ParsedAngleChain, key: Pick<AngleCalculationKey, 'given' | 'unknown'>): Rational[] {
  const measures = placeholderMeasures(key.given)
  return parsed.terms.map((term) => {
    for (const node of variableNodes(term.expr)) {
      const name = angleOfVariable(node.name)
      if (name !== undefined && key.given[name] !== undefined) continue
      const position = node.span?.start ?? term.span.start
      const message =
        name === key.unknown
          ? `Den Winkel ${name} sollst du berechnen. Setze nur Winkel ein, die du kennst.`
          : `Den Winkel ${name ?? node.name} kennst du hier nicht.`
      throw new TermError('unknown-letter', message, position)
    }
    const value = toPolynomial(insertMeasures(term.expr, measures)).constantValue()
    if (value === undefined) throw new TermError('unknown-letter', 'Setze für jeden Winkel seine Gradzahl ein.', term.span.start)
    return value
  })
}

export type AngleCalculationCheckResult =
  | { kind: 'correct' }
  /**
   * Final. `result`: the last term is right; `consistent`: all terms are
   * equal to each other (calculated right, but wrong approach); `at`: the
   * first term that is not the expected angle.
   */
  | { kind: 'wrong'; result: boolean; consistent: boolean; at?: { index: number; span: Span } }
  /** Right value, but not yet in the required form; `span` points to the part concerned. */
  | { kind: 'wrong-form'; hint: FormHint; span?: Span }
  | { kind: 'invalid'; error: TermErrorInfo }

function angleHint(code: FormHintCode, unknown: AngleName, span?: Span): AngleCalculationCheckResult {
  const messages: Partial<Record<FormHintCode, string>> = {
    'missing-quantity': `Beginne mit dem gesuchten Winkel: ${unknown} = …`,
    'wrong-quantity': `Gesucht ist der Winkel ${unknown}. Beginne mit ${unknown} = …`,
    'unevaluated-result': 'Rechne bis zu einer einzelnen Gradzahl aus, z. B. γ = 180° − 50° − 60° = 70°.',
    'missing-calculation': 'Schreibe die Rechnung dazu, z. B. γ = 180° − α − β = 180° − 50° − 60° = 70°.',
  }
  const message = messages[code] ?? formHint(code).message
  return { kind: 'wrong-form', hint: { code, message }, ...(span ? { span } : {}) }
}

/**
 * Checks an angle calculation (acceptance criterion 3) in this order:
 * 1. readable, only given angles (else `invalid`)
 * 2. every term equals the expected angle (else `wrong`, final)
 * 3. form (else `wrong-form`, new attempt): angle in front, the angle asked
 *    for, result worked out to a single number, at least one calculation
 *    term before the result (an angle name such as in `γ = α = 50°` counts)
 */
export function checkAngleCalculation(key: AngleCalculationKey, input: string): AngleCalculationCheckResult {
  const read = attempt(() => {
    const parsed = parseAngleChain(input)
    return { parsed, values: angleChainValues(parsed, key) }
  })
  if (!read.ok) return { kind: 'invalid', error: read.error }

  const { parsed, values } = read.value
  const expected = Rational.of(key.value)
  const terms = parsed.terms
  const index = values.findIndex((value) => !value.equals(expected))
  if (index >= 0) {
    const first = values[0]
    const last = values[values.length - 1]
    const term = terms[index]
    return {
      kind: 'wrong',
      result: last !== undefined && last.equals(expected),
      consistent: first !== undefined && values.every((value) => value.equals(first)),
      ...(term ? { at: { index, span: term.span } } : {}),
    }
  }

  if (!parsed.quantity) return angleHint('missing-quantity', key.unknown)
  if (parsed.quantity.name !== key.unknown) return angleHint('wrong-quantity', key.unknown, parsed.quantity.span)
  const result = terms[terms.length - 1]
  if (!result) return angleHint('missing-calculation', key.unknown)
  if (resultForm(result.expr) !== 'number') return angleHint('unevaluated-result', key.unknown, result.span)
  if (!terms.slice(0, -1).some((term) => resultForm(term.expr) === 'unevaluated')) {
    return angleHint('missing-calculation', key.unknown)
  }
  return { kind: 'correct' }
}

/** A typed mistake that explains a wrong measurement. */
export type AngleMistake =
  /** Read on the other scale of the set square: 180° − x. */
  | 'other-scale'
  /** Measured the angle between the legs instead of the reflex angle: 360° − x. */
  | 'inner-angle'

export type AngleValueCheckResult =
  | { kind: 'correct' }
  /** Final; `given` in degrees, `mistake` if it explains the value. */
  | { kind: 'wrong'; given: number; mistake?: AngleMistake }
  | { kind: 'wrong-form'; hint: FormHint; span?: Span }
  | { kind: 'invalid'; error: TermErrorInfo }

/** A single unsigned number such as `47` (also `47,5`); undefined for anything else. */
function plainValue(expr: Expr): Rational | undefined {
  const body = unwrapGroups(expr)
  return body.type === 'num' ? body.value : undefined
}

/** The mistake that leads from the true value to `given`, if any. */
export function angleMistake(value: number, given: number): AngleMistake | undefined {
  if (value <= 180) return value !== 90 && given === 180 - value ? 'other-scale' : undefined
  if (given === 360 - value) return 'inner-angle'
  if (given === value - 180 && value !== 270) return 'other-scale'
  return undefined
}

/**
 * Checks a measured angle: `47`, `47°`, `α = 47°` or `alpha = 47`. The value
 * must be a single number in whole degrees (else `wrong-form`, new attempt);
 * a wrong value is final; a wrong angle name in front is a form hint.
 */
export function checkAngleValue(key: { name: AngleName; value: number }, input: string): AngleValueCheckResult {
  const read = attempt(() => {
    const parsed = parseAngleChain(input)
    for (const term of parsed.terms) {
      const [node] = variableNodes(term.expr)
      if (node) {
        throw new TermError('unknown-letter', 'Gib die Gradzahl an, die du abliest, z. B. 47°.', node.span?.start ?? term.span.start)
      }
    }
    return parsed
  })
  if (!read.ok) return { kind: 'invalid', error: read.error }
  const { quantity, terms } = read.value
  const [term] = terms
  const value = term && terms.length === 1 ? plainValue(term.expr) : undefined
  if (!term || value === undefined) {
    const hint = { code: 'unevaluated-result' as const, message: `Gib nur die Gradzahl an, z. B. ${key.name} = 47°.` }
    return { kind: 'wrong-form', hint, ...(term ? { span: term.span } : {}) }
  }
  if (!value.isInteger()) return { kind: 'wrong-form', hint: formHint('whole-degrees'), span: term.span }
  const given = value.toNumber()
  if (given !== key.value) {
    const mistake = angleMistake(key.value, given)
    return { kind: 'wrong', given, ...(mistake ? { mistake } : {}) }
  }
  if (quantity && quantity.name !== key.name) {
    const hint = { code: 'wrong-quantity' as const, message: `Der Winkel heißt ${key.name}: ${key.name} = …` }
    return { kind: 'wrong-form', hint, span: quantity.span }
  }
  return { kind: 'correct' }
}
