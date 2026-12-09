import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { createRng, type ConstructionTask } from '../math'
import { generatePracticeSeries, type AnglePracticeSubtopicId } from '../practice/constructionSession'
import { STORAGE_KEY } from '../practice/progress'
import ConstructionPractice from './ConstructionPractice'

const MEASURE = 'geometrie/winkel-und-dreiecke/winkel-messen'
const ANGLE_SUM = 'geometrie/winkel-und-dreiecke/winkelsumme'
const SEED = 7
/** Series tests click through ten tasks, some of them on the board; the full parallel run needs more than 5 s. */
const SERIES_TIMEOUT = 30_000

beforeEach(() => {
  localStorage.clear()
})

/** Keys that move the mark of the set square from 90° to `target` (PageUp/PageDown 10°, arrows 1°). */
function markKeys(target: number): string {
  const diff = target - 90
  const tens = Math.trunc(Math.abs(diff) / 10)
  const ones = Math.abs(diff) % 10
  const page = diff > 0 ? '{PageUp}' : '{PageDown}'
  const arrow = diff > 0 ? '{ArrowRight}' : '{ArrowLeft}'
  return page.repeat(tens) + arrow.repeat(ones)
}

function setup(topic: AnglePracticeSubtopicId, seed = SEED) {
  const tasks = generatePracticeSeries(topic, createRng(seed))
  const user = userEvent.setup()
  const view = render(<ConstructionPractice topic={topic} rng={createRng(seed)} />)
  const status = () => within(screen.getByRole('status'))
  const check = () => user.click(screen.getByRole('button', { name: 'Prüfen' }))
  const write = (label: string, text: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: text } })

  /**
   * Draws the second leg with the keyboard: S as the centre (Ende), lay the
   * set square onto SP (Enter), put it down (Enter, mark at 90°), move the
   * mark to `mark` and draw (Enter).
   */
  const drawLeg = async (mark: number) => {
    const sheet = screen.getByRole('application')
    act(() => sheet.focus())
    await user.keyboard(`{End}{Enter}{Enter}${markKeys(mark)}{Enter}`)
  }

  const answerRight = async (task: ConstructionTask) => {
    if (task.kind === 'angle-calculation') write('Deine Rechnung', task.calculation.answer)
    else if (task.kind === 'measure-angle') write('Gemessener Winkel', String(task.value))
    else if (task.kind === 'draw-angle') await drawLeg(task.value <= 180 ? task.value : 360 - task.value)
    else throw new Error(`unexpected task: ${task.kind}`)
    await check()
  }

  const next = async (index: number) => {
    await user.click(screen.getByRole('button', { name: index + 1 < tasks.length ? 'Nächste Aufgabe' : 'Ergebnis ansehen' }))
  }

  return { tasks, user, view, status, check, write, drawLeg, answerRight, next }
}

describe('ConstructionPractice: calculations', () => {
  it('starts with a figure and the chain with the keys of the angles', () => {
    const s = setup(ANGLE_SUM)
    const task = s.tasks[0]!
    expect(task.kind).toBe('angle-calculation')
    expect(screen.getByText('Aufgabe 1 von 10')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Figur zur Aufgabe\. Dreieck ABC/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Deine Rechnung')).toBeInTheDocument()
    for (const name of ['alpha', 'beta', 'gamma', 'delta', 'Grad']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument()
    }
    expect(screen.queryByRole('application')).toBeNull()
  })

  it('gives a form hint, keeps the task open, then accepts the chain', async () => {
    const s = setup(ANGLE_SUM)
    const task = s.tasks[0]!
    if (task.kind !== 'angle-calculation') throw new Error('unexpected')
    s.write('Deine Rechnung', `${task.calculation.unknown} = ${task.calculation.value}°`)
    await s.check()
    expect(s.status().getByText('Form nicht ok')).toBeInTheDocument()
    expect(screen.getByLabelText('Deine Rechnung')).toHaveFocus()
    s.write('Deine Rechnung', task.calculation.answer)
    await s.check()
    expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
    expect(s.status().getByText('Rechnung ok')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Musterlösung' })).toHaveFocus()
    expect(screen.getByRole('img', { name: /^Figur zur Musterlösung\./ })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Lösungsweg' })).toBeInTheDocument()
  })

  it('finishes a wrong chain and marks the first wrong term', async () => {
    const s = setup(ANGLE_SUM)
    const task = s.tasks[0]!
    if (task.kind !== 'angle-calculation') throw new Error('unexpected')
    const { unknown, value } = task.calculation
    s.write('Deine Rechnung', `${unknown} = ${value + 1}° = ${value + 1}°`)
    await s.check()
    expect(s.status().getByText('✗ Leider falsch.')).toBeInTheDocument()
    expect(s.status().getByText('Ergebnis nicht ok')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Nächste Aufgabe' })).toBeInTheDocument()
  })

  it('reveals the solution and counts the task as wrong', async () => {
    const s = setup(ANGLE_SUM)
    await s.user.click(screen.getByRole('button', { name: 'Lösung anzeigen' }))
    expect(s.status().getByText(/Die Aufgabe zählt als nicht gelöst/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Musterlösung' })).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Nächste Aufgabe' })).toBeInTheDocument()
  })

  it(
    'accepts the model answers of a whole series and stores the result',
    async () => {
      const s = setup(ANGLE_SUM)
      for (let i = 0; i < s.tasks.length; i++) {
        await s.answerRight(s.tasks[i]!)
        expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
        await s.next(i)
      }
      expect(screen.getByRole('heading', { name: 'Serie geschafft: 10 von 10 richtig' })).toHaveFocus()
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '').topics[ANGLE_SUM]).toEqual({
        answered: 10,
        correct: 10,
        lastSeries: { correct: 10, total: 10 },
      })
    },
    SERIES_TIMEOUT,
  )
})

describe('ConstructionPractice: measuring and drawing', () => {
  it('measures on the board with the set square only and types the degrees', async () => {
    const s = setup(MEASURE)
    const task = s.tasks[0]!
    if (task.kind !== 'measure-angle') throw new Error('unexpected')
    expect(screen.getByRole('application', { name: /^Blatt: Winkel α messen\./ })).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toEqual([screen.getByRole('radio', { name: 'Geodreieck' })])
    s.write('Gemessener Winkel', `α = ${task.value}°`)
    await s.check()
    expect(s.status().getByText('Messung ok')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Figur zur Musterlösung\./ })).toBeInTheDocument()
  })

  it('explains a reading on the other scale', async () => {
    const s = setup(MEASURE)
    const task = s.tasks[0]!
    if (task.kind !== 'measure-angle') throw new Error('unexpected')
    s.write('Gemessener Winkel', String(180 - task.value))
    await s.check()
    expect(s.status().getByText('Messung nicht ok')).toBeInTheDocument()
    expect(s.status().getByText(/auf der anderen Skala abgelesen/)).toBeInTheDocument()
  })

  it('draws the leg with the keyboard; without a leg only a hint', async () => {
    const s = setup(MEASURE)
    await s.user.click(screen.getByRole('button', { name: 'Lösung anzeigen' }))
    await s.next(0)
    const task = s.tasks[1]!
    if (task.kind !== 'draw-angle') throw new Error('unexpected')
    expect(screen.getByRole('application', { name: /^Blatt: Winkel α antragen\./ })).toHaveFocus()
    await s.check()
    expect(s.status().getByText(/Zeichne zuerst den zweiten Schenkel/)).toBeInTheDocument()
    await s.drawLeg(task.value)
    await s.check()
    expect(s.status().getByText('Winkel ok')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Blatt zur Musterlösung\./ })).toBeInTheDocument()
    expect(s.view.container.querySelector('.board-attempt')).toBeNull()
  })

  it('shows a wrong leg dashed in the model solution', async () => {
    const s = setup(MEASURE)
    await s.user.click(screen.getByRole('button', { name: 'Lösung anzeigen' }))
    await s.next(0)
    const task = s.tasks[1]!
    if (task.kind !== 'draw-angle') throw new Error('unexpected')
    await s.drawLeg(180 - task.value)
    await s.check()
    expect(s.status().getByText('Winkel nicht ok')).toBeInTheDocument()
    expect(s.status().getByText(/auf der anderen Skala angetragen/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Dein Schenkel gestrichelt in Rot\.$/ })).toBeInTheDocument()
    expect(s.view.container.querySelectorAll('.board-attempt')).toHaveLength(1)
  })

  it(
    'accepts the model answers of a whole series',
    async () => {
      const s = setup(MEASURE)
      for (let i = 0; i < s.tasks.length; i++) {
        await s.answerRight(s.tasks[i]!)
        expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
        await s.next(i)
      }
      expect(screen.getByRole('heading', { name: 'Serie geschafft: 10 von 10 richtig' })).toHaveFocus()
    },
    SERIES_TIMEOUT,
  )
})
