import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'
import { checkDrawing, createRng, DECIMAL, equationToText, generateGeometrySeries, operationToText, type GeometryTask } from '../math'
import { isDrawingTask, toGridPoint, toPoint } from '../practice/geometryDrawing'
import { STORAGE_KEY } from '../practice/progress'
import GeometryPractice from './GeometryPractice'

const TOPIC = 'geometrie/vierecke-und-flaechen/dreieck'
const SEED = 4
/** Series tests click through ten tasks with many lines; the full parallel run needs more than 5 s. */
const SERIES_TIMEOUT = 30_000

beforeEach(() => {
  localStorage.clear()
})

/** "x = 2, y = −3" → { x: 2, y: -3 } */
function position(slider: HTMLElement) {
  const match = /x = (−?\d+), y = (−?\d+)/.exec(slider.getAttribute('aria-valuetext') ?? '')
  if (!match) throw new Error('No position')
  const n = (s: string) => Number(s.replace('−', '-'))
  return { x: n(match[1]!), y: n(match[2]!) }
}

/** The first seed whose series has a task of the kind among its first tasks (the drawing tasks depend on the seed). */
function seedWith(kind: GeometryTask['kind']): number {
  for (let seed = 1; seed < 200; seed++) {
    if (generateGeometrySeries(TOPIC, createRng(seed)).some((t) => t.kind === kind)) return seed
  }
  throw new Error(`no series with a ${kind} task`)
}

function setup(seed = SEED) {
  const tasks = generateGeometrySeries(TOPIC, createRng(seed))
  const user = userEvent.setup()
  render(<GeometryPractice topic={TOPIC} rng={createRng(seed)} />)
  const write = (label: string, text: string) => fireEvent.change(screen.getByLabelText(label), { target: { value: text } })
  const status = () => within(screen.getByRole('status'))
  const check = () => user.click(screen.getByRole('button', { name: 'Prüfen' }))

  const slider = (name: string) => screen.getByRole('slider', { name: `Punkt ${name}` })

  /** Moves a point with the arrow keys; it must have the focus. */
  const moveTo = async (name: string, target: { x: number; y: number }) => {
    const at = position(slider(name))
    const keys = [
      ...Array<string>(Math.abs(target.x - at.x)).fill(target.x > at.x ? '{ArrowRight}' : '{ArrowLeft}'),
      ...Array<string>(Math.abs(target.y - at.y)).fill(target.y > at.y ? '{ArrowUp}' : '{ArrowDown}'),
    ]
    if (keys.length) await user.keyboard(keys.join(''))
    expect(position(slider(name))).toEqual(target)
  }

  /** Sets the point of a drawing task with the keyboard only. */
  const setPoint = async (name: string, target: { x: number; y: number }) => {
    await user.click(screen.getByRole('button', { name: 'Punkt setzen' }))
    expect(slider(name)).toHaveFocus()
    await moveTo(name, target)
  }

  const answerRight = async (task: GeometryTask) => {
    if (isDrawingTask(task)) {
      const solution = task.kind === 'draw-height' ? task.foot : task.solution[task.solution.length - 1]
      if (!solution) throw new Error('no solution')
      await setPoint(task.wanted, toGridPoint(solution))
      await check()
      if (task.kind !== 'draw-height') return
      write('Deine Rechnung', task.calculation.answer)
      await user.click(screen.getByRole('radio', { name: task.calculation.unit }))
      await check()
      return
    }
    if (task.kind !== 'reverse') {
      write('Deine Rechnung', task.calculation.answer)
      await user.click(screen.getByRole('radio', { name: task.calculation.unit }))
      await check()
      return
    }
    write('Formel eingesetzt', equationToText(task.substitution, DECIMAL))
    await check()
    for (const step of task.equation.steps) {
      write('Umformung', operationToText(step.operation, DECIMAL))
      write('Neue Zeile', equationToText(step.equation, DECIMAL))
      await user.click(screen.getByRole('button', { name: 'Zeile prüfen' }))
    }
    await user.click(screen.getByRole('radio', { name: task.unit }))
    await check()
  }

  const next = async (index: number) => {
    await user.click(screen.getByRole('button', { name: index + 1 < tasks.length ? 'Nächste Aufgabe' : 'Ergebnis ansehen' }))
  }
  /** Finishes the tasks before `index` with the model answers. */
  const skipTo = async (index: number) => {
    for (let i = 0; i < index; i++) {
      await answerRight(tasks[i]!)
      await next(i)
    }
  }
  return { tasks, user, write, status, check, answerRight, next, skipTo, slider, setPoint }
}

describe('GeometryPractice', () => {
  it('starts with an area task: figure, chain and unit choice', () => {
    const s = setup()
    expect(s.tasks[0]?.kind).toBe('area')
    expect(screen.getByText('Aufgabe 1 von 10')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /^Figur zur Aufgabe\. Dreieck/ })).toBeInTheDocument()
    expect(screen.getByLabelText('Deine Rechnung')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'cm' })).not.toBeChecked()
    expect(screen.getByRole('radio', { name: 'cm²' })).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'A gleich' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Komma' })).toBeInTheDocument()
  })

  it('asks for the unit, keeps the chain and moves the focus to the unit choice', async () => {
    const s = setup()
    const task = s.tasks[0]!
    if (task.kind !== 'area' && task.kind !== 'perimeter') throw new Error('unexpected')
    s.write('Deine Rechnung', task.calculation.answer)
    await s.check()
    expect(s.status().getByText(/Wähle noch die Einheit/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'cm' })).toHaveFocus()
    expect(screen.getByLabelText('Deine Rechnung')).toHaveValue(task.calculation.answer)
  })

  it('finishes a wrong unit as wrong and shows the model solution', async () => {
    const s = setup()
    const task = s.tasks[0]!
    if (task.kind !== 'area' && task.kind !== 'perimeter') throw new Error('unexpected')
    s.write('Deine Rechnung', task.calculation.answer)
    await s.user.click(screen.getByRole('radio', { name: 'cm' }))
    await s.check()
    expect(s.status().getByText(/Leider falsch/)).toBeInTheDocument()
    expect(s.status().getByText('Einheit nicht ok')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Musterlösung' })).toHaveFocus()
    expect(screen.getByRole('img', { name: /^Figur zur Musterlösung/ })).toBeInTheDocument()
    expect(screen.getByRole('list', { name: 'Lösungsweg' })).toBeInTheDocument()
  })

  it('counts "Lösung anzeigen" as not solved', async () => {
    const s = setup()
    await s.user.click(screen.getByRole('button', { name: 'Lösung anzeigen' }))
    expect(s.status().getByText(/zählt als nicht gelöst/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Musterlösung' })).toBeInTheDocument()
  })

  it(
    'solves a Rückwärts task: fill in, lines with decimal comma, unit',
    async () => {
      const s = setup()
      const index = s.tasks.findIndex((t) => t.kind === 'reverse')
      await s.skipTo(index)
      const task = s.tasks[index]!
      if (task.kind !== 'reverse') throw new Error('no Rückwärts task')
      expect(screen.getByRole('img', { name: new RegExp(`^Figur zur Aufgabe\\..* ${task.unknown} gesucht`) })).toBeInTheDocument()
      expect(screen.getByLabelText('Formel eingesetzt')).toHaveFocus()
      s.write('Formel eingesetzt', equationToText(task.substitution, DECIMAL))
      await s.check()
      expect(s.status().getByText(/Richtig eingesetzt/)).toBeInTheDocument()
      expect(screen.getByLabelText('Umformung')).toHaveFocus()
      expect(screen.getByRole('list', { name: 'Deine Rechnung' })).toBeInTheDocument()
      expect(screen.queryByLabelText('Lösungsmenge')).not.toBeInTheDocument()
      for (const step of task.equation.steps) {
        s.write('Umformung', operationToText(step.operation, DECIMAL))
        s.write('Neue Zeile', equationToText(step.equation, DECIMAL))
        await s.user.click(screen.getByRole('button', { name: 'Zeile prüfen' }))
      }
      expect(s.status().getByText(new RegExp(`${task.unknown} steht allein`))).toBeInTheDocument()
      expect(screen.getByRole('radio', { name: 'cm' })).toHaveFocus()
      await s.user.click(screen.getByRole('radio', { name: 'cm' }))
      await s.check()
      expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
    },
    SERIES_TIMEOUT,
  )

  it(
    'asks for the point and moves the focus to "Punkt setzen"',
    async () => {
      const s = setup(seedWith('draw-height'))
      const index = s.tasks.findIndex(isDrawingTask)
      await s.skipTo(index)
      expect(screen.getByRole('group', { name: /^Gitter:/ })).toBeInTheDocument()
      expect(screen.queryByRole('img', { name: /^Figur zur Aufgabe/ })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Punkt setzen' })).toHaveFocus()
      expect(screen.getByRole('button', { name: 'Punkt entfernen' })).toBeDisabled()
      await s.check()
      expect(s.status().getByText(/Setze zuerst den Punkt/)).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Punkt setzen' })).toHaveFocus()
      expect(screen.queryByRole('heading', { name: 'Musterlösung' })).not.toBeInTheDocument()
    },
    SERIES_TIMEOUT,
  )

  it(
    'locks the right foot, then asks for the area calculation',
    async () => {
      const s = setup(seedWith('draw-height'))
      const index = s.tasks.findIndex((t) => t.kind === 'draw-height')
      await s.skipTo(index)
      const task = s.tasks[index]!
      if (task.kind !== 'draw-height') throw new Error('no height task')
      await s.setPoint(task.wanted, toGridPoint(task.foot))
      await s.check()
      expect(s.status().getByText(/ist der Fußpunkt der Höhe/)).toBeInTheDocument()
      expect(screen.getByLabelText('Deine Rechnung')).toHaveFocus()
      expect(screen.queryByRole('button', { name: 'Punkt setzen' })).not.toBeInTheDocument()
      expect(screen.queryByRole('slider', { name: `Punkt ${task.wanted}` })).not.toBeInTheDocument()
      s.write('Deine Rechnung', task.calculation.answer)
      await s.user.click(screen.getByRole('radio', { name: task.calculation.unit }))
      await s.check()
      expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
      expect(s.status().getByText('Fußpunkt ok')).toBeInTheDocument()
    },
    SERIES_TIMEOUT,
  )

  it(
    'ends a wrong foot with the model solution and the own foot dashed',
    async () => {
      const s = setup(seedWith('draw-height'))
      const index = s.tasks.findIndex((t) => t.kind === 'draw-height')
      await s.skipTo(index)
      await s.user.click(screen.getByRole('button', { name: 'Punkt setzen' }))
      await s.check()
      expect(s.status().getByText(/Leider falsch/)).toBeInTheDocument()
      expect(s.status().getByText(/nicht der Fußpunkt/)).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Musterlösung' })).toHaveFocus()
      expect(screen.getByRole('group', { name: /^Gitter zur Musterlösung/ })).toBeInTheDocument()
      expect(screen.getByRole('img', { name: /^Punkt dein F:/ })).toBeInTheDocument()
      expect(screen.getByText(/gestrichelt in Rot/)).toBeInTheDocument()
      expect(screen.getByRole('list', { name: 'Lösungsweg' })).toBeInTheDocument()
    },
    SERIES_TIMEOUT,
  )

  it(
    'finishes a figure with a wrong point wrong and shows the own figure dashed',
    async () => {
      const s = setup(seedWith('draw-area'))
      const index = s.tasks.findIndex((t) => t.kind === 'draw-area')
      await s.skipTo(index)
      const task = s.tasks[index]!
      if (task.kind !== 'draw-area') throw new Error('no draw-area task')
      // A corner of the window whose figure has another area than the task asks for.
      const wrong = [
        { x: 12, y: 10 },
        { x: 0, y: 10 },
        { x: 12, y: 0 },
        { x: 0, y: 0 },
      ].find((p) => {
        const result = checkDrawing(task, toPoint(p))
        return result.kind === 'wrong' && !result.area
      })
      if (!wrong) throw new Error('no wrong corner')
      await s.setPoint(task.wanted, wrong)
      await s.check()
      expect(s.status().getByText(/Leider falsch/)).toBeInTheDocument()
      expect(s.status().getByText('Fläche nicht ok')).toBeInTheDocument()
      expect(screen.getByRole('img', { name: /^Deine Figur/ })).toBeInTheDocument()
      expect(screen.getByText(/gestrichelt in Rot/)).toBeInTheDocument()
    },
    SERIES_TIMEOUT,
  )

  it(
    'accepts the model answers of a whole series and stores the result',
    async () => {
      const s = setup()
      for (let i = 0; i < s.tasks.length; i++) {
        await s.answerRight(s.tasks[i]!)
        expect(s.status().getByText('✓ Richtig!')).toBeInTheDocument()
        await s.next(i)
      }
      expect(screen.getByRole('heading', { name: 'Serie geschafft: 10 von 10 richtig' })).toHaveFocus()
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '').topics[TOPIC]).toEqual({
        answered: 10,
        correct: 10,
        lastSeries: { correct: 10, total: 10 },
      })
    },
    SERIES_TIMEOUT,
  )
})
