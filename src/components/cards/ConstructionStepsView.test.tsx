import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ConstructionStepsWidget } from '../../cards'
import { DURATION } from '../../motion'
import { mockReducedMotion } from '../../test/matchMedia'
import ConstructionStepsView from './ConstructionStepsView'

const sss: ConstructionStepsWidget = { kind: 'construction-steps', construction: { kind: 'triangle', given: { a: 4, b: 5, c: 6 } } }
const sws: ConstructionStepsWidget = { kind: 'construction-steps', construction: { kind: 'triangle', given: { b: 5, c: 6, α: 50 } } }

afterEach(() => {
  Reflect.deleteProperty(window, 'matchMedia')
  Reflect.deleteProperty(Element.prototype, 'animate')
  vi.restoreAllMocks()
})

/** jsdom has no Web Animations API; this records every call. */
function recordAnimations() {
  const calls = vi.fn((keyframes: Keyframe[], options: KeyframeAnimationOptions) => ({
    keyframes,
    options,
    finished: Promise.resolve(),
    cancel: () => {},
  }))
  Object.defineProperty(Element.prototype, 'animate', {
    configurable: true,
    value(keyframes: Keyframe[], options: KeyframeAnimationOptions) {
      return calls(keyframes, options)
    },
  })
  return calls
}

function setup(w: ConstructionStepsWidget) {
  const user = userEvent.setup()
  const view = render(<ConstructionStepsView widget={w} />)
  const live = () => view.container.querySelector('[aria-live="polite"]')
  const sheet = () => view.container.querySelector('svg.construction-steps-svg')
  return { user, view, live, sheet }
}

describe('ConstructionStepsView', () => {
  it('constructs SSS step by step with the steps listed below', async () => {
    mockReducedMotion(true)
    const { user, view, live, sheet } = setup(sss)
    expect(sheet()).toHaveAttribute('role', 'img')
    expect(sheet()?.getAttribute('aria-label')).toBe(
      'Konstruktion. Konstruktionsblatt, 12 mal 10 cm. Konstruiere das Dreieck ABC mit a = 4 cm, b = 5 cm und c = 6 cm. Der Punkt A ist schon eingezeichnet.',
    )
    expect(screen.getByText(/^Konstruiere das Dreieck ABC mit/, { selector: 'p' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Konstruktion' })).toBeNull()
    expect(view.container.querySelectorAll('.board-point')).toHaveLength(1)
    expect(screen.getByText('0 von 5 Schritten')).toBeInTheDocument()

    const step = screen.getByRole('button', { name: 'Nächster Schritt' })
    await user.click(step)
    const list = () => within(screen.getByRole('list', { name: 'Konstruktion' })).getAllByRole('listitem')
    expect(list()).toHaveLength(1)
    expect(list()[0]).toHaveTextContent('Zeichne die Strecke AB mit c = 6 cm.')
    expect(list()[0]).toHaveAttribute('aria-current', 'step')
    expect(live()).toHaveTextContent('Schritt 1 von 5: Zeichne die Strecke AB mit c = 6 cm.')
    expect(view.container.querySelector('.board-segment.is-new')).not.toBeNull()

    await user.click(step)
    expect(view.container.querySelector('.board-circle.is-new')).not.toBeNull()
    expect(view.container.querySelector('.construction-steps-radius-text')).toHaveTextContent('r = 5 cm')
    expect(list()[0]).not.toHaveAttribute('aria-current')

    await user.click(step)
    await user.click(step)
    expect(view.container.querySelectorAll('.board-snap')).toHaveLength(1)
    expect(view.container.querySelector('.construction-steps-radius-text')).toBeNull()
    expect(list()[3]).toHaveTextContent('Der zweite Schnittpunkt')

    await user.click(step)
    expect(screen.getByText('5 von 5 Schritten')).toBeInTheDocument()
    expect(view.container.querySelectorAll('.board-segment')).toHaveLength(3)
    expect(view.container.querySelector('.board-circle.is-new')).toBeNull()

    await user.click(screen.getByRole('button', { name: 'Von vorn' }))
    expect(screen.getByText('0 von 5 Schritten')).toBeInTheDocument()
    expect(view.container.querySelector('.board-circle')).toBeNull()
  })

  it('shows the set square while an angle is drawn', async () => {
    mockReducedMotion(true)
    const { user, view } = setup(sws)
    const step = screen.getByRole('button', { name: 'Nächster Schritt' })
    await user.click(step)
    expect(view.container.querySelector('.board-square')).toBeNull()
    await user.click(step)
    expect(view.container.querySelector('.board-square')).not.toBeNull()
    expect(view.container.querySelector('[data-label="α = 50°"]')).not.toBeNull()
    await user.click(step)
    expect(view.container.querySelector('.board-square')).toBeNull()
    expect(view.container.querySelector('[data-label="α = 50°"]')).not.toBeNull()
  })

  it('shows the last step at once with reduced motion', async () => {
    mockReducedMotion(true)
    const { user } = setup(sss)
    const all = screen.getByRole('button', { name: 'Alle zeigen' })
    await user.click(all)
    expect(screen.getByText('5 von 5 Schritten')).toBeInTheDocument()
    expect(all).toHaveAttribute('aria-disabled', 'true')
  })

  it('draws lines and circles with the Web Animations API', async () => {
    const calls = recordAnimations()
    const { user } = setup(sss)
    expect(calls).not.toHaveBeenCalled()
    const step = screen.getByRole('button', { name: 'Nächster Schritt' })
    await user.click(step)
    const strokes = () => calls.mock.calls.filter(([keyframes]) => Number(keyframes[0]?.strokeDashoffset) > 0)
    // AB: 6 cm = 120 SVG units, drawn from A.
    expect(strokes()).toHaveLength(1)
    expect(Number(strokes()[0]?.[0][0]?.strokeDashoffset)).toBeCloseTo(120, 1)
    expect(strokes()[0]?.[0][1]?.strokeDashoffset).toBe(0)
    expect(strokes()[0]?.[1]).toEqual(expect.objectContaining({ duration: DURATION.move, fill: 'none' }))

    calls.mockClear()
    await user.click(step)
    // Circle about A with r = 5 cm: 2π · 100 SVG units, drawn in one second.
    expect(strokes()).toHaveLength(1)
    expect(Number(strokes()[0]?.[0][0]?.strokeDashoffset)).toBeCloseTo(2 * Math.PI * 100, 1)
    expect(strokes()[0]?.[1]).toEqual(expect.objectContaining({ duration: 1000 }))
  })

  it('uses the label of the widget', () => {
    const { sheet } = setup({ ...sss, label: 'SSS' })
    expect(sheet()?.getAttribute('aria-label')).toMatch(/^SSS\. Konstruktionsblatt/)
  })
})
