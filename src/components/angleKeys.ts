import type { AngleName } from '../math'
import type { MathKey } from './MathInput'

const SPOKEN: Readonly<Record<AngleName, string>> = { α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta' }

const ANGLES: readonly MathKey[] = (['α', 'β', 'γ', 'δ'] as const).map((name) => ({ text: name, label: SPOKEN[name] }))

const DEGREE: MathKey = { text: '°', label: 'Grad' }

const SYMBOLS: readonly MathKey[] = [
  { text: '=', label: 'Gleichheitszeichen' },
  { text: '+', label: 'Plus' },
  { text: '−', label: 'Minus' },
  { text: '·', label: 'Malpunkt' },
  { text: ':', label: 'Geteilt durch' },
  { text: '(', label: 'Klammer auf' },
  { text: ')', label: 'Klammer zu' },
]

function quantityKey(name: AngleName): MathKey {
  return { text: `${name} = `, display: `${name} =`, label: `${SPOKEN[name]} gleich`, wide: true }
}

/**
 * Keys for an angle calculation such as `γ = 180° − α − β = 180° − 50° − 60° = 70°`:
 * the angle asked for, all four angle names (not only the given ones, so the
 * keys give nothing away), the degree sign and the symbols.
 */
export function angleCalculationKeys(unknown: AngleName): readonly MathKey[] {
  return [quantityKey(unknown), ...ANGLES, DEGREE, ...SYMBOLS]
}

/** Keys for a measured angle such as `α = 47°`. */
export function measureKeys(name: AngleName): readonly MathKey[] {
  return [quantityKey(name), DEGREE]
}
