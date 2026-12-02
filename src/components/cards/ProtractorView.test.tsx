import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PROTRACTOR_HINT, type ProtractorWidget } from '../../cards'
import ProtractorView from './ProtractorView'

const widget: ProtractorWidget = { kind: 'protractor', start: 47 }

function setup(w: ProtractorWidget = widget) {
  const user = userEvent.setup()
  const view = render(<ProtractorView widget={w} />)
  const live = () => view.container.querySelector('[aria-live="polite"]')
  const slider = () => screen.getByRole('slider', { name: 'Schenkel SQ' })
  const reading = () => view.container.querySelector('.protractor-reading')
  return { user, view, live, slider, reading }
}

// The frame is −5,4…5,4 × −0,9…5,6 cm: viewBox −108 −112 216 130; rendered at 216 px, 1 cm is 20 px.
const clientX = (x: number) => 108 + 20 * x
const clientY = (y: number) => 112 - 20 * y

function mockSize(container: HTMLElement) {
  const svg = container.querySelector('svg.protractor-svg')
  if (!svg) throw new Error('missing svg')
  vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 216,
    bottom: 130,
    width: 216,
    height: 130,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
  return svg
}

describe('ProtractorView', () => {
  it('lays the set square on S, stresses the outer row and shows the lens', () => {
    const { view, slider, reading } = setup()
    expect(
      screen.getByRole('group', {
        name: 'Winkel messen. Winkel α bei S zwischen SP und SQ. Das Geodreieck liegt mit der Mitte auf S, die Nullkante auf SP; SP zeigt nach rechts',
      }),
    ).toBeInTheDocument()
    expect(view.container.querySelector('svg.protractor-svg')).toHaveAttribute('viewBox', '-108 -112 216 130')
    expect(slider()).toHaveAttribute('aria-roledescription', 'drehbarer Schenkel')
    expect(slider()).toHaveAttribute('aria-valuenow', '47')
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 47°; außen 47°, innen 133°')
    expect(reading()).toHaveTextContent('Die 0 der äußeren Skala liegt auf SP. Lies außen ab: α = 47°.')
    const square = view.container.querySelector('.board-square')
    expect(square?.querySelectorAll('.board-square-number.is-counting:not(.is-inner)')).toHaveLength(19)
    expect(square?.querySelectorAll('.board-square-number.is-inner.is-faded')).toHaveLength(19)
    const lens = view.container.querySelector('svg.board-lens')
    expect(lens).toHaveAttribute('data-focus', '47')
    expect(lens?.querySelector('.board-lens-row.is-counting')).toHaveTextContent('außen')
    expect(view.container.querySelector('.angle-text')).toHaveAttribute('data-label', 'α')
    expect(screen.getByText(PROTRACTOR_HINT)).toBeInTheDocument()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('turns SQ with the keys and announces both rows', async () => {
    const { user, live, slider, reading } = setup()
    act(() => slider().focus())
    await user.keyboard('{ArrowRight}')
    expect(slider()).toHaveAttribute('aria-valuenow', '48')
    expect(live()).toHaveTextContent('SQ: außen 48°, innen 132°. Die 0 der äußeren Skala liegt auf SP: α = 48°.')
    await user.keyboard('{End}')
    expect(reading()).toHaveTextContent('Lies außen ab: α = 179°.')
    await user.keyboard('{ArrowUp}')
    expect(live()).toHaveTextContent('Ende der Skala.')
    expect(fireEvent.keyDown(slider(), { key: 'PageDown' })).toBe(false)
    expect(slider()).toHaveAttribute('aria-valuenow', '169')
  })

  it('reads the inner row with SP to the left and switches sides', async () => {
    const { user, view, live, slider, reading } = setup({ kind: 'protractor', start: 47, switchable: true, target: 133 })
    const status = () => view.container.querySelector('.line-status')
    expect(status()).toHaveTextContent('Ziel: Stelle α = 133° ein.')
    await user.click(screen.getByRole('button', { name: 'SP auf die andere Seite' }))
    expect(slider()).toHaveAttribute('aria-valuenow', '133')
    expect(slider()).toHaveAttribute('aria-valuetext', 'α = 133°; außen 47°, innen 133°')
    expect(reading()).toHaveTextContent('Die 0 der inneren Skala liegt auf SP. Lies innen ab: α = 133°.')
    expect(live()).toHaveTextContent(
      'SP zeigt jetzt nach links. SQ: außen 47°, innen 133°. Die 0 der inneren Skala liegt auf SP: α = 133°. Geschafft: α = 133°.',
    )
    expect(status()).toHaveClass('is-done')
    expect(view.container.querySelectorAll('.board-square .board-square-number.is-inner.is-counting')).toHaveLength(19)
  })

  it('turns SQ by dragging Q and by tapping the sheet', () => {
    const { view, live, slider } = setup()
    const svg = mockSize(view.container)
    const q = slider()
    fireEvent.pointerDown(q, { pointerId: 1, button: 0, clientX: clientX(3.07), clientY: clientY(3.29) })
    expect(q).toHaveFocus()
    fireEvent.pointerMove(q, { pointerId: 1, clientX: clientX(0), clientY: clientY(4) })
    expect(slider()).toHaveAttribute('aria-valuenow', '90')
    expect(live()?.textContent).toBe('')
    fireEvent.pointerUp(q, { pointerId: 1 })
    expect(live()).toHaveTextContent('SQ: außen 90°, innen 90°.')
    fireEvent.click(svg, { clientX: clientX(-2), clientY: clientY(2) })
    expect(slider()).toHaveAttribute('aria-valuenow', '135')
    expect(live()).toHaveTextContent('SQ: außen 135°, innen 45°. Die 0 der äußeren Skala liegt auf SP: α = 135°.')
  })
})
