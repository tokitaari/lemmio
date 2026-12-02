import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { buildIsoscelesTask, buildThirdAngleTask } from '../../math'
import AngleFigure from './AngleFigure'

const texts = (container: HTMLElement, selector: string) => [...container.querySelectorAll(selector)].map((t) => t.textContent)

describe('AngleFigure', () => {
  it('is one image described by its angles, with arcs, labels and names', () => {
    const { container } = render(<AngleFigure figure={buildThirdAngleTask({ α: 50, β: 60 }).figure} label="Figur zur Aufgabe" />)
    const svg = screen.getByRole('img', {
      name: 'Figur zur Aufgabe. Dreieck ABC. Winkel α bei A: 50°, Winkel β bei B: 60° und Winkel γ bei C gesucht.',
    })
    expect(svg.querySelector('g')).toHaveAttribute('aria-hidden', 'true')
    expect(texts(container, '.angle-text')).toEqual(['α = 50°', 'β = 60°', 'γ = ?'])
    expect(texts(container, '.angle-letter')).toEqual(['α', 'β', 'γ'])
    expect(texts(container, '.shape-text-vertex').sort()).toEqual(['A', 'B', 'C'])
    expect(container.querySelectorAll('.angle-arc')).toHaveLength(3)
    expect(container.querySelectorAll('.angle-sector.is-unknown')).toHaveLength(1)
    expect(container.querySelector('.angle-text.is-unknown')?.textContent).toBe('γ = ?')
  })

  it('marks equal sides and a right angle', () => {
    const { container } = render(<AngleFigure figure={buildIsoscelesTask({ base: 70 }).figure} />)
    expect(container.querySelectorAll('.angle-tick')).toHaveLength(2)
    const right = render(<AngleFigure figure={buildThirdAngleTask({ γ: 90, α: 20 }).figure} />)
    expect(right.container.querySelectorAll('.angle-dot')).toHaveLength(1)
  })

  it('keeps 1 cm at the size of the other figures', () => {
    const { container } = render(<AngleFigure figure={buildThirdAngleTask({ α: 50, β: 60 }).figure} />)
    const svg = container.querySelector('svg')
    const width = Number(svg?.getAttribute('viewBox')?.split(' ')[2])
    expect(svg?.style.maxWidth).toBe(`${Math.round(width * 1.25)}px`)
  })
})
