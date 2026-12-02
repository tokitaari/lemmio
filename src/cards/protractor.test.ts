// @vitest-environment node
import { describe, expect, it } from 'vitest'
import {
  aimProtractor,
  angleValue,
  buildProtractor,
  countingRow,
  describeProtractor,
  initialProtractor,
  protractorAnnouncement,
  protractorCrossing,
  protractorKey,
  protractorKeyOf,
  protractorLayout,
  protractorProblems,
  protractorValueText,
  reachesProtractorTarget,
  readingText,
  switchedAnnouncement,
  switchSide,
  withAngle,
} from './protractor'
import type { ProtractorWidget } from './types'

const widget = (extra: Partial<ProtractorWidget> = {}): ProtractorWidget => ({ kind: 'protractor', start: 47, ...extra })

describe('protractor checks', () => {
  it('accepts whole degrees within 1…179', () => {
    expect(protractorProblems(widget())).toEqual([])
    expect(protractorProblems(widget({ start: 1, first: 'left', switchable: true, target: 179 }))).toEqual([])
  })

  it('reports the start, the side and the target', () => {
    expect(protractorProblems(widget({ start: 180 }))).toEqual(['protractor: start must be whole degrees within 1…179'])
    expect(protractorProblems(widget({ start: 47.5 }))).toEqual(['protractor: start must be whole degrees within 1…179'])
    expect(protractorProblems(widget({ first: 'up' as never }))).toEqual(['protractor: first must be "right" or "left"'])
    expect(protractorProblems(widget({ target: 0 }))).toEqual(['protractor: target must be whole degrees within 1…179'])
    expect(protractorProblems(widget({ target: 47 }))).toEqual(['protractor: target equals the start value'])
  })
})

describe('protractor state', () => {
  it('reads outside with SP to the right and inside with SP to the left', () => {
    const right = initialProtractor(buildProtractor(widget()))
    expect(right).toEqual({ first: 'right', q: 47 })
    expect(angleValue(right)).toBe(47)
    expect(countingRow(right.first)).toBe('outer')
    const left = initialProtractor(buildProtractor(widget({ start: 125, first: 'left' })))
    expect(left).toEqual({ first: 'left', q: 55 })
    expect(angleValue(left)).toBe(125)
    expect(countingRow(left.first)).toBe('inner')
  })

  it('turns SQ with the keys in terms of α', () => {
    const right = withAngle('right', 47)
    expect(protractorKey(right, 'up')).toEqual({ kind: 'moved', state: { first: 'right', q: 48 } })
    expect(protractorKey(right, 'page-down')).toEqual({ kind: 'moved', state: { first: 'right', q: 37 } })
    expect(protractorKey(right, 'home')).toEqual({ kind: 'moved', state: { first: 'right', q: 1 } })
    expect(protractorKey(withAngle('right', 175), 'page-up')).toEqual({ kind: 'moved', state: { first: 'right', q: 179 } })
    expect(protractorKey(withAngle('right', 179), 'up')).toEqual({ kind: 'edge' })
    expect(protractorKey(withAngle('right', 1), 'end')).toEqual({ kind: 'moved', state: { first: 'right', q: 179 } })
    // With SP to the left a larger α means a smaller outer value.
    expect(protractorKey(withAngle('left', 125), 'up')).toEqual({ kind: 'moved', state: { first: 'left', q: 54 } })
    expect(protractorKeyOf('ArrowRight')).toBe('up')
    expect(protractorKeyOf('ArrowDown')).toBe('down')
    expect(protractorKeyOf('PageUp')).toBe('page-up')
    expect(protractorKeyOf('Enter')).toBeNull()
  })

  it('points SQ to the pointer in whole degrees, at the ends below the zero edge', () => {
    const state = withAngle('right', 47)
    expect(aimProtractor(state, { x: 0, y: 2 })).toEqual({ first: 'right', q: 90 })
    expect(aimProtractor(state, { x: 1, y: 1.02 })).toEqual({ first: 'right', q: 46 })
    expect(aimProtractor(state, { x: 2, y: -1 })).toEqual({ first: 'right', q: 1 })
    expect(aimProtractor(state, { x: -2, y: -1 })).toEqual({ first: 'right', q: 179 })
    expect(aimProtractor(state, { x: 0.1, y: 0.1 })).toBe(state)
  })

  it('moves SP to the other side; SQ stays, α becomes 180° − α', () => {
    const switched = switchSide(withAngle('right', 47))
    expect(switched).toEqual({ first: 'left', q: 47 })
    expect(angleValue(switched)).toBe(133)
  })

  it('knows when the target is reached', () => {
    const model = buildProtractor(widget({ target: 125, switchable: true }))
    expect(reachesProtractorTarget(model, withAngle('right', 47))).toBe(false)
    expect(reachesProtractorTarget(model, withAngle('left', 125))).toBe(true)
  })
})

describe('protractor drawing and texts', () => {
  it('lays out the legs and the arc between SP and SQ', () => {
    const right = protractorLayout(withAngle('right', 47))
    expect(right.P).toEqual({ x: 4.5, y: 0 })
    expect(right.Q.x).toBeCloseTo(4.5 * Math.cos((47 * Math.PI) / 180), 9)
    expect([right.mark.from, right.mark.sweep, right.mark.label?.letter, right.mark.label?.text]).toEqual([0, 47, 'α', ''])
    const left = protractorLayout(withAngle('left', 125))
    expect(left.P.x).toBeCloseTo(-4.5, 9)
    expect([left.mark.from, left.mark.sweep]).toEqual([55, 125])
    expect(protractorCrossing(withAngle('left', 125))).toEqual({
      leg: { direction: 55, kind: 'segment', name: 'SQ', toward: 'Q' },
      outer: 55,
    })
  })

  it('says which row counts', () => {
    const model = buildProtractor(widget({ target: 133 }))
    const right = withAngle('right', 47)
    expect(readingText(right)).toBe('Die 0 der äußeren Skala liegt auf SP. Lies außen ab: α = 47°.')
    expect(readingText(withAngle('left', 125))).toBe('Die 0 der inneren Skala liegt auf SP. Lies innen ab: α = 125°.')
    expect(protractorValueText(right)).toBe('α = 47°; außen 47°, innen 133°')
    expect(protractorAnnouncement(model, right)).toBe('SQ: außen 47°, innen 133°. Die 0 der äußeren Skala liegt auf SP: α = 47°.')
    expect(switchedAnnouncement(model, switchSide(right))).toBe(
      'SP zeigt jetzt nach links. SQ: außen 47°, innen 133°. Die 0 der inneren Skala liegt auf SP: α = 133°. Geschafft: α = 133°.',
    )
    expect(describeProtractor(right)).toBe(
      'Winkel α bei S zwischen SP und SQ. Das Geodreieck liegt mit der Mitte auf S, die Nullkante auf SP; SP zeigt nach rechts',
    )
  })
})
