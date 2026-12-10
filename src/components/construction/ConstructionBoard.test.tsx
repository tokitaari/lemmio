import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createBoard, pointNamed, type BoardState } from '../../construction'
import { buildDrawAngleTask, buildMeasureAngleTask, polarPoint, pt } from '../../math'
import ConstructionBoard, { type ConstructionBoardProps } from './ConstructionBoard'

afterEach(() => {
  vi.restoreAllMocks()
})

type HarnessProps = Omit<ConstructionBoardProps, 'state' | 'onChange'> & {
  initial: BoardState
  onChange?: (state: BoardState) => void
}

/** Holds the board like a widget or a practice does. */
function Harness({ initial, onChange, ...props }: HarnessProps) {
  const [state, setState] = useState(initial)
  return (
    <ConstructionBoard
      {...props}
      state={state}
      onChange={(next) => {
        onChange?.(next)
        setState(next)
      }}
    />
  )
}

const withA = () => createBoard({ points: { A: pt(2, 2) }, segments: [], equal: [], angles: [] })

function setup(props: HarnessProps) {
  const user = userEvent.setup()
  const view = render(<Harness label="Probe" {...props} />)
  const sheet = screen.getByRole('application', { name: /Konstruktionsblatt/ })
  const live = () => view.container.querySelector('[aria-live="polite"]')?.textContent
  const list = () => within(screen.getByRole('list', { name: 'Auf dem Blatt' })).getAllByRole('listitem').map((li) => li.textContent)
  return { user, view, sheet, live, list }
}

// The viewBox is −12 −12 264 224; rendered at 264 × 224 px one cm is 20 px, and the sheet starts 12 px in.
const clientX = (x: number) => 12 + 20 * x
const clientY = (y: number) => 12 + 20 * (10 - y)

function mockSize(sheet: HTMLElement) {
  vi.spyOn(sheet, 'getBoundingClientRect').mockReturnValue({
    left: 0,
    top: 0,
    right: 264,
    bottom: 224,
    width: 264,
    height: 224,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

function press(sheet: HTMLElement, x: number, y: number, kind: 'down' | 'move' | 'up') {
  const init = { pointerId: 1, button: 0, clientX: clientX(x), clientY: clientY(y) }
  if (kind === 'down') fireEvent.pointerDown(sheet, init)
  else if (kind === 'move') fireEvent.pointerMove(sheet, init)
  else fireEvent.pointerUp(sheet, init)
}

describe('drawing', () => {
  it('names the sheet, the tools and what is on it', () => {
    setup({ initial: createBoard({ points: { A: pt(2, 2), B: pt(8, 2) }, segments: [['A', 'B']], equal: [], angles: [] }) })
    expect(screen.getByRole('application', { name: 'Probe. Konstruktionsblatt, 12 mal 10 cm, Karopapier mit 0,5-cm-Kästchen' })).toHaveAttribute(
      'aria-roledescription',
      'Konstruktionsbrett',
    )
    const tools = within(screen.getByRole('group', { name: 'Werkzeug' })).getAllByRole('radio')
    expect(tools.map((r) => r.closest('label')?.textContent)).toEqual(['Lineal', 'Gerade', 'Zirkel', 'Geodreieck'])
    expect(screen.getByRole('radio', { name: 'Lineal' })).toBeChecked()
    expect(within(screen.getByRole('list', { name: 'Auf dem Blatt' })).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Punkt A (gegeben)',
      'Punkt B (gegeben)',
      'Strecke AB, 6 cm (gegeben)',
    ])
    expect(screen.getByRole('button', { name: 'Rückgängig' })).toHaveAttribute('aria-disabled', 'true')
    expect(screen.getByRole('button', { name: 'Alles löschen' })).toHaveAttribute('aria-disabled', 'true')
  })

  it('offers the name tool only with names', () => {
    setup({ initial: withA(), pointNames: ['C'] })
    expect(screen.getByRole('radio', { name: 'Punkt benennen' })).toBeInTheDocument()
  })
})

describe('keyboard', () => {
  it('chooses a point, draws a segment, undoes and clears', async () => {
    const onChange = vi.fn()
    const { user, sheet, live, list } = setup({ initial: withA(), onChange })
    act(() => sheet.focus())
    await user.keyboard('{ArrowRight}')
    expect(live()).toBe('A (1 von 1)')
    await user.keyboard('{Enter}')
    expect(live()).toBe('Strecke von A: 1 cm, Richtung 0°')
    expect(screen.getByText(/Tippe auf das Ende/)).toBeInTheDocument()
    await user.keyboard('{ArrowUp}{ArrowUp}{PageUp}')
    expect(live()).toBe('Strecke von A: 2 cm, Richtung 10°')
    await user.keyboard('{Enter}')
    expect(live()).toBe('Strecke von A, 2 cm gezeichnet.')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(list()).toEqual(['Punkt A (gegeben)', 'Strecke von A, 2 cm'])

    await user.click(screen.getByRole('button', { name: 'Rückgängig' }))
    expect(live()).toBe('Rückgängig: Strecke von A, 2 cm entfernt.')
    expect(list()).toEqual(['Punkt A (gegeben)'])
  })

  it('draws a circle and clears the drawing', async () => {
    const { user, sheet, live, list } = setup({ initial: withA() })
    await user.click(screen.getByRole('radio', { name: 'Zirkel' }))
    act(() => sheet.focus())
    await user.keyboard('{ArrowRight}{Enter}{ArrowUp}{ArrowUp}{Escape}')
    expect(live()).toBe('Abgebrochen. Zurück bei A.')
    await user.keyboard('{Enter}{PageUp}{PageUp}{Enter}')
    expect(live()).toBe('Kreis um A mit r = 3 cm gezeichnet.')
    expect(list()).toEqual(['Punkt A (gegeben)', 'Kreis um A mit r = 3 cm'])
    await user.click(screen.getByRole('button', { name: 'Alles löschen' }))
    expect(live()).toBe('Alles gelöscht. Die gegebene Figur bleibt.')
    expect(list()).toEqual(['Punkt A (gegeben)'])
  })

  it('keeps the arrow keys from the card deck and lets Escape pass while choosing', () => {
    const { sheet } = setup({ initial: withA() })
    // fireEvent returns false if the default was prevented.
    expect(fireEvent.keyDown(sheet, { key: 'ArrowLeft' })).toBe(false)
    expect(fireEvent.keyDown(sheet, { key: 'Escape' })).toBe(true)
    expect(fireEvent.keyDown(sheet, { key: 'a' })).toBe(true)
  })
})

describe('pointer', () => {
  it('draws a circle by dragging from its center', () => {
    const { sheet, live, list } = setup({ initial: withA() })
    fireEvent.click(screen.getByRole('radio', { name: 'Zirkel' }))
    mockSize(sheet)
    press(sheet, 2.2, 2.1, 'down')
    expect(live()).toBe('Kreis um A: r = 1 cm')
    press(sheet, 2, 4, 'move')
    press(sheet, 2, 5.1, 'move')
    press(sheet, 2, 5.1, 'up')
    expect(live()).toBe('Kreis um A mit r = 3 cm gezeichnet.')
    expect(list()).toEqual(['Punkt A (gegeben)', 'Kreis um A mit r = 3 cm'])
  })

  it('draws a segment with two taps and snaps it to the raster', () => {
    const { sheet, live, list } = setup({ initial: withA() })
    mockSize(sheet)
    press(sheet, 2, 2, 'down')
    press(sheet, 2, 2, 'up')
    expect(live()).toBe('Strecke von A: 1 cm, Richtung 0°')
    press(sheet, 6.1, 2.1, 'down')
    press(sheet, 6.1, 2.1, 'up')
    expect(live()).toBe('Strecke von A, 4 cm gezeichnet.')
    expect(list()).toEqual(['Punkt A (gegeben)', 'Strecke von A, 4 cm'])
  })

  it('ends a segment on a snap point and names it', () => {
    const { sheet, live, list, view } = setup({
      initial: createBoard({ points: { A: pt(2, 2), B: pt(7, 6) }, segments: [], equal: [], angles: [] }),
      pointNames: ['C'],
    })
    mockSize(sheet)
    press(sheet, 2, 2, 'down')
    press(sheet, 6.6, 5.8, 'move')
    press(sheet, 6.6, 5.8, 'up')
    expect(live()).toBe('Strecke AB, 6,4 cm gezeichnet.')
    expect(list()).toContain('Strecke AB, 6,4 cm')

    // Away from every snap point nothing starts.
    press(sheet, 10, 9, 'down')
    expect(live()).toBe('Beginne an einem Punkt oder Schnittpunkt.')
    press(sheet, 10, 9, 'up')

    fireEvent.click(screen.getByRole('radio', { name: 'Punkt benennen' }))
    expect(screen.getByText('Punkt benennen: Tippe auf einen Schnittpunkt; er heißt dann C.')).toBeInTheDocument()
    press(sheet, 7, 6, 'down')
    expect(live()).toBe('Der Punkt heißt schon B.')
    press(sheet, 7, 6, 'up')
    expect(view.container.querySelectorAll('.board-point')).toHaveLength(2)
  })

  it('names an intersection', () => {
    const seen: { state?: BoardState } = {}
    const initial = createBoard({ points: { A: pt(2, 4), B: pt(8, 4) }, segments: [], equal: [], angles: [] })
    const { sheet, live } = setup({
      initial,
      pointNames: ['C'],
      onChange: (s) => {
        seen.state = s
      },
    })
    fireEvent.click(screen.getByRole('radio', { name: 'Zirkel' }))
    mockSize(sheet)
    for (const x of [2, 8]) {
      press(sheet, x, 4, 'down')
      press(sheet, x, 9, 'move')
      press(sheet, x, 9, 'up')
    }
    expect(live()).toBe('Kreis um B mit r = 5 cm gezeichnet. 2 neue Schnittpunkte.')
    fireEvent.click(screen.getByRole('radio', { name: 'Punkt benennen' }))
    press(sheet, 5.2, 7.8, 'down')
    press(sheet, 5.2, 7.8, 'up')
    expect(live()).toBe('Punkt C benannt.')
    const C = seen.state && pointNamed(seen.state, 'C')
    expect(C?.x).toBeCloseTo(5, 9)
    expect(C?.y).toBeCloseTo(8, 9)
  })
  it('lets the learner choose the name while more than one is free', () => {
    const seen: { state?: BoardState } = {}
    const { sheet, live } = setup({
      initial: createBoard({ points: { S: pt(2, 4) }, segments: [], equal: [], angles: [] }),
      pointNames: ['B', 'C'],
      onChange: (s) => {
        seen.state = s
      },
    })
    mockSize(sheet)
    // A segment of 4 cm to the right: its end is the only unnamed snap point.
    press(sheet, 2, 4, 'down')
    press(sheet, 6, 4, 'move')
    press(sheet, 6, 4, 'up')
    expect(screen.queryByRole('group', { name: 'Name' })).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Punkt benennen' }))
    const group = screen.getByRole('group', { name: 'Name' })
    expect(within(group).getByRole('radio', { name: 'B' })).toBeChecked()
    fireEvent.click(within(group).getByRole('radio', { name: 'C' }))
    expect(screen.getByText('Punkt benennen: Tippe auf einen Schnittpunkt; er heißt dann C.')).toBeInTheDocument()
    press(sheet, 6, 4, 'down')
    press(sheet, 6, 4, 'up')
    expect(live()).toBe('Punkt C benannt.')
    expect(seen.state && pointNamed(seen.state, 'C')?.x).toBeCloseTo(6, 9)
    // Only B is left: no choice any more.
    expect(screen.queryByRole('group', { name: 'Name' })).toBeNull()
    expect(screen.getByText('Punkt benennen: Tippe auf einen Schnittpunkt; er heißt dann B.')).toBeInTheDocument()
  })
})

describe('set square', () => {
  it('measures with the keyboard: reads both rows, shows the lens, turns over and is put away', async () => {
    const task = buildMeasureAngleTask(47, 20)
    const { user, view, sheet, live, list } = setup({ initial: createBoard(task.figure), setSquare: 'read' })
    expect(list()).toContain('Winkel α bei S (gesucht)')
    expect(view.container.querySelector('.angle-text')?.textContent).toBe('α = ?')
    await user.click(screen.getByRole('radio', { name: 'Geodreieck' }))
    act(() => sheet.focus())
    // Snap points by name: P, Q, S; Ende chooses S.
    await user.keyboard('{End}{Enter}')
    expect(live()).toBe('Geodreieck an S. Nullkante auf SP, die äußere Skala beginnt bei P mit 0°.')
    expect(view.container.querySelector('.board-square')).not.toBeNull()
    expect(view.container.querySelector('.board-lens')).toBeNull()
    await user.keyboard('{Enter}')
    expect(live()).toBe('Geodreieck liegt. Markierung auf SQ: außen 47°, innen 133°.')
    expect(view.container.querySelector('.board-lens')).toHaveAttribute('data-focus', '47')
    // Reading only: Enter draws nothing.
    await user.keyboard('{Enter}')
    expect(list()).toHaveLength(6)

    await user.click(screen.getByRole('button', { name: 'Umdrehen' }))
    expect(live()).toBe('Umgedreht. Geodreieck liegt. Keine Linie kreuzt die Skala. Markierung auf der Mittellinie: außen 90°, innen 90°.')
    await user.click(screen.getByRole('button', { name: 'Weglegen' }))
    expect(live()).toBe('Geodreieck weggelegt.')
    expect(view.container.querySelector('.board-square')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Umdrehen' })).toBeNull()
  })

  it('draws an angle with two taps: one lays it down, one on the scale draws the leg with an arc', () => {
    const task = buildDrawAngleTask(40, 0)
    const { view, sheet, live, list } = setup({ initial: createBoard(task.figure) })
    fireEvent.click(screen.getByRole('radio', { name: 'Geodreieck' }))
    mockSize(sheet)
    press(sheet, 6, 5, 'down')
    press(sheet, 6, 5, 'up')
    expect(live()).toBe('Geodreieck liegt. Keine Linie kreuzt die Skala. Markierung auf der Mittellinie: außen 90°, innen 90°.')
    const target = polarPoint(pt(6, 5), 3, 40)
    press(sheet, target.x, target.y, 'down')
    press(sheet, target.x, target.y, 'up')
    expect(live()).toBe('Strahl von S, Richtung 40° gezeichnet. Mit Winkelbogen.')
    expect(list()).toEqual(['Punkt S (gegeben)', 'Punkt P (gegeben)', 'Strecke SP, 4 cm (gegeben)', 'Strahl von S, Richtung 40°', 'Winkelbogen bei S'])
    expect(view.container.querySelectorAll('.angle-mark.is-drawn')).toHaveLength(1)
    // The set square stays where it is for the next angle.
    expect(view.container.querySelector('.board-square')).not.toBeNull()
  })

  it('turns when dragged at its centre: the middle line follows the pointer', () => {
    const task = buildDrawAngleTask(40, 0)
    const { view, sheet, live } = setup({ initial: createBoard(task.figure) })
    fireEvent.click(screen.getByRole('radio', { name: 'Geodreieck' }))
    mockSize(sheet)
    press(sheet, 6, 5, 'down')
    press(sheet, 6, 5, 'up')
    press(sheet, 6, 5, 'down')
    const toward = polarPoint(pt(6, 5), 3, 120)
    press(sheet, toward.x, toward.y, 'move')
    press(sheet, toward.x, toward.y, 'up')
    expect(view.container.querySelector('.board-square')).toHaveAttribute('data-rotation', '30')
    expect(live()).toBe('Geodreieck liegt. Keine Linie kreuzt die Skala. Markierung auf der Mittellinie: außen 90°, innen 90°.')
  })
})
