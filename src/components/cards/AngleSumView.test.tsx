import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ANGLE_SUM_HINT, type AngleSumWidget } from '../../cards'
import AngleSumView from './AngleSumView'

const widget: AngleSumWidget = { kind: 'angle-sum', start: { α: 50, β: 60 } }

function setup(w: AngleSumWidget = widget) {
  const user = userEvent.setup()
  const view = render(<AngleSumView widget={w} />)
  const live = () => view.container.querySelector('[aria-live="polite"]')
  const slider = () => screen.getByRole('slider', { name: 'Punkt C' })
  return { user, view, live, slider }
}

// The frame is −3,8…9,8 × −1,3…7,3 cm: viewBox −76 −146 272 172; rendered at 272 px, 1 cm is 20 px.
const clientX = (x: number) => 76 + 20 * x
const clientY = (y: number) => 146 - 20 * y

function mockSize(container: HTMLElement) {
  const svg = container.querySelector('svg')
  if (!svg) throw new Error('missing svg')
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 272,
    bottom: 172,
    width: 272,
    height: 172,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

describe('AngleSumView', () => {
  it('draws the triangle with named arcs, C as a slider and the sum line', () => {
    const { view, slider } = setup()
    expect(screen.getByRole('group', { name: 'Dreieck mit ziehbarer Ecke C. Dreieck ABC mit AB = 6 cm; A und B fest, C ziehbar' })).toBeInTheDocument()
    expect(view.container.querySelector('svg')).toHaveAttribute('viewBox', '-76 -146 272 172')
    expect(slider()).toHaveAttribute('aria-roledescription', 'verschiebbarer Punkt')
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 50°, β = 60°, γ = 70°')
    expect([...view.container.querySelectorAll('.angle-text')].map((t) => t.getAttribute('data-label'))).toEqual(['α', 'β', 'γ'])
    expect(view.container.querySelectorAll('.angle-sum-mark.is-alpha .angle-arc')).toHaveLength(1)
    expect(view.container.querySelector('.angle-sum-line')).toHaveTextContent('α + β + γ = 50° + 60° + 70° = 180°')
    expect(view.container.querySelector('.angle-sum-kind')).toHaveTextContent('Das Dreieck ist spitzwinklig.')
    expect(screen.getByText(ANGLE_SUM_HINT)).toBeInTheDocument()
    expect(view.container.querySelector('.line-status')).toBeNull()
  })

  it('moves C with the arrow keys, announces each step and goes back with Home', async () => {
    const { user, live, slider } = setup()
    act(() => slider().focus())
    await user.keyboard('{ArrowRight}')
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 48°, β = 63°, γ = 69°')
    expect(live()).toHaveTextContent('α = 48°, β = 63°, γ = 69°. Summe 180°. Das Dreieck ist spitzwinklig.')
    await user.keyboard('{Home}')
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 50°, β = 60°, γ = 70°')
    // The keys are handled here, so the card deck does not turn the card.
    expect(fireEvent.keyDown(slider(), { key: 'ArrowLeft' })).toBe(false)
    expect(fireEvent.keyDown(slider(), { key: 'Enter' })).toBe(true)
  })

  it('says when C reaches the edge of its area', async () => {
    const { user, live, slider } = setup()
    act(() => slider().focus())
    for (let i = 0; i < 12; i++) await user.keyboard('{ArrowUp}')
    expect(live()).toHaveTextContent('C: Grenze erreicht.')
  })

  it('drags C, snaps to whole degrees and announces when released', () => {
    const { view, live, slider } = setup()
    mockSize(view.container)
    const c = slider()
    fireEvent.pointerDown(c, { pointerId: 1, button: 0, clientX: clientX(3.55), clientY: clientY(4.24) })
    expect(c).toHaveFocus()
    fireEvent.pointerMove(c, { pointerId: 1, clientX: clientX(3), clientY: clientY(3) })
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 45°, β = 45°, γ = 90°')
    expect(live()?.textContent).toBe('')
    fireEvent.pointerUp(c, { pointerId: 1 })
    expect(live()).toHaveTextContent(
      'α = 45°, β = 45°, γ = 90°. Summe 180°. Das Dreieck ist rechtwinklig (γ = 90°) und gleichschenklig (α = β).',
    )
    expect(view.container.querySelector('.angle-sum-line')).toHaveTextContent('α + β + γ = 45° + 45° + 90° = 180°')
  })

  it('shows the target and when it is reached', async () => {
    const { user, view, live, slider } = setup({ ...widget, target: { angle: 'α', value: 48 } })
    const status = () => view.container.querySelector('.line-status')
    expect(status()).toHaveTextContent('Ziel: Bringe α auf 48°.')
    act(() => slider().focus())
    await user.keyboard('{ArrowRight}')
    expect(status()).toHaveTextContent('Geschafft: α = 48°.')
    expect(status()).toHaveClass('is-done')
    expect(live()).toHaveTextContent('Geschafft: α = 48°.')
  })
})
