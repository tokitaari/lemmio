import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { TearCornersWidget } from '../../cards'
import { DURATION } from '../../motion'
import { mockReducedMotion } from '../../test/matchMedia'
import TearCornersView from './TearCornersView'

const acute: TearCornersWidget = { kind: 'tear-corners', angles: { α: 50, β: 60 } }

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

function setup(w: TearCornersWidget) {
  const user = userEvent.setup()
  const view = render(<TearCornersView widget={w} />)
  const live = () => view.container.querySelector('[aria-live="polite"]')
  const figure = () => view.container.querySelector('svg.tear-svg')
  const pieces = () => view.container.querySelectorAll('.tear-piece')
  return { user, view, live, figure, pieces }
}

describe('TearCornersView', () => {
  it('tears off the corners, lays them at g and ends with the straight angle', async () => {
    mockReducedMotion(true)
    const { user, view, live, figure, pieces } = setup(acute)
    expect(figure()).toHaveAttribute('role', 'img')
    expect(figure()).toHaveAttribute(
      'aria-label',
      'Ecken abreißen. Dreieck ABC mit α = 50°, β = 60° und γ = 70°. Ein Dreieck mit den Winkeln α, β und γ.',
    )
    expect(pieces()).toHaveLength(3)
    expect([...pieces()].map((p) => p.getAttribute('data-piece'))).toEqual(['α', 'β', 'γ'])
    expect(view.container.querySelector('.tear-piece.is-alpha')).toHaveTextContent('α')
    expect(screen.getByText('0 von 3 Schritten')).toBeInTheDocument()

    const step = screen.getByRole('button', { name: 'Nächster Schritt' })
    await user.click(step)
    expect(view.container.querySelector('.tear-triangle.is-torn')).not.toBeNull()
    expect(view.container.querySelector('.tear-line')).toBeNull()
    expect(live()).toHaveTextContent('Reiße die drei Ecken ab.')

    await user.click(step)
    expect(view.container.querySelector('.tear-line')).toHaveTextContent('D')
    expect(view.container.querySelector('.tear-straight')).toBeNull()

    await user.click(step)
    expect(view.container.querySelector('.tear-straight')).not.toBeNull()
    expect(view.container.querySelector('.angle-sum-line')).toHaveTextContent('α + β + γ = 50° + 60° + 70° = 180°')
    expect(live()).toHaveTextContent('gestreckten Winkel. α + β + γ = 50° + 60° + 70° = 180°.')
    expect(screen.getByText('3 von 3 Schritten')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Von vorn' }))
    expect(screen.getByText('0 von 3 Schritten')).toBeInTheDocument()
    expect(view.container.querySelector('.tear-triangle.is-torn')).toBeNull()
    expect(view.container.querySelector('.angle-sum-line')).toBeNull()
  })

  it('shows the last step at once with reduced motion', async () => {
    mockReducedMotion(true)
    const { user, view } = setup(acute)
    const all = screen.getByRole('button', { name: 'Alle zeigen' })
    await user.click(all)
    expect(screen.getByText('3 von 3 Schritten')).toBeInTheDocument()
    expect(view.container.querySelector('.tear-straight')).not.toBeNull()
    expect(all).toHaveAttribute('aria-disabled', 'true')
  })

  it('moves the corners and turns γ with the Web Animations API', async () => {
    const calls = recordAnimations()
    const { user } = setup(acute)
    expect(calls).not.toHaveBeenCalled()
    const step = screen.getByRole('button', { name: 'Nächster Schritt' })
    await user.click(step)
    const moves = calls.mock.calls.filter(([keyframes]) => String(keyframes[0]?.transform).startsWith('translate('))
    expect(moves).toHaveLength(3)
    expect(moves[0]?.[1]).toEqual(expect.objectContaining({ duration: DURATION.move, fill: 'none' }))

    await user.click(step)
    calls.mockClear()
    await user.click(step)
    const turn = calls.mock.calls.find(([keyframes]) => String(keyframes[0]?.transform).includes('rotate(-180deg)'))
    expect(turn).toBeDefined()
    expect(String(turn?.[0][1]?.transform)).toContain('rotate(0deg)')
  })

  it('uses the label of the widget', () => {
    const { figure } = setup({ ...acute, label: 'Winkelsumme zeigen' })
    expect(figure()?.getAttribute('aria-label')).toMatch(/^Winkelsumme zeigen\. Dreieck ABC/)
  })
})
