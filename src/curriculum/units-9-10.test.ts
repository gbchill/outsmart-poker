import { describe, expect, it } from 'vitest'
import { baseComboCount, handClassOf } from '../engine/combos.ts'
import {
  callFrequency,
  playedStacks,
  pushFrequency,
  stackRangesText,
} from '../engine/pushfoldCharts.ts'
import { parseRange, rangeComboCount } from '../engine/ranges.ts'
import { RFI, firstSeatOpening, type Seat } from './data/rfi-ranges.ts'
import { makeExercise } from './lesson.ts'
import type { Exercise, NumericExercise } from './types.ts'
import { findSkill } from './units.ts'

const SEEDS = 200
function* exercises(id: string): Generator<Exercise> {
  const skill = findSkill(id)!.skill
  for (let seed = 1; seed <= SEEDS; seed++) yield makeExercise(skill, seed * 7907, seed % 5)
}

const stackOf = (ex: Exercise) => Number(/(\d+)bb stacks/.exec(ex.context!)![1])
const heroClass = (ex: Exercise) => handClassOf(ex.table!.hero![0]!, ex.table!.hero![1]!)

describe('unit 9: preflop opens, recomputed', () => {
  it('reading the grid: names, combo counts and range sizes', () => {
    for (const ex of exercises('reading-the-grid')) {
      if (ex.kind === 'choice' && ex.prompt.includes('outlined square')) {
        expect(ex.options[ex.answer]).toBe(ex.grid!.mark)
        // The grid must not name the square it asks about.
        expect(ex.grid!.hideNames).toBe(true)
      } else if (ex.kind === 'choice') {
        expect(ex.options[ex.answer]).toBe(String(baseComboCount(ex.grid!.mark!)))
      } else if (ex.kind === 'numeric' && ex.unit === 'combos') {
        const text = /The shaded range is (.*)\./.exec(ex.context!)![1]!
        expect(ex.answer).toBe(rangeComboCount(parseRange(text)))
      } else if (ex.kind === 'numeric') {
        const shaded = new Set(Object.keys(ex.grid!.cells))
        expect(Math.abs(ex.answer - (rangeComboCount(shaded) / 1326) * 100)).toBeLessThan(0.051)
      }
    }
  })

  it('raise or fold matches the seat’s range, and both answers come up', () => {
    let raises = 0
    let decisions = 0
    for (const ex of exercises('rfi-by-seat')) {
      if (ex.kind !== 'choice') throw new Error('expected a choice')
      if (ex.table?.seat) {
        decisions++
        const seat = ex.table.seat as Seat
        const cls = heroClass(ex)
        expect(ex.answer === 1).toBe(RFI[seat].has(cls))
        expect(ex.solutionGrid!.mark).toBe(cls)
        if (ex.answer === 1) raises++
      } else {
        const cls = /\*\*(.+)\*\*/.exec(ex.prompt)![1]!
        expect(ex.options[ex.answer]).toBe(firstSeatOpening(cls))
      }
    }
    expect(raises / decisions).toBeGreaterThan(0.3)
    expect(raises / decisions).toBeLessThan(0.7)
  })
})

describe('unit 10: push or fold, recomputed', () => {
  it('prices a shove from the stack sizes', () => {
    for (const ex of exercises('push-fold-why')) {
      const n = ex as NumericExercise
      const s = stackOf(ex)
      const expected = ex.context!.includes('never wins')
        ? (s - 0.5) / (s + 1)
        : ex.context!.includes('raise to 2.5bb')
          ? (s - 2.5) / (2 * s)
          : (s - 1) / (2 * s)
      expect(Math.abs(n.answer - expected * 100)).toBeLessThan(0.051)
    }
  })

  for (const [id, freq] of [
    ['sb-push', pushFrequency],
    ['bb-call', callFrequency],
  ] as const) {
    it(`${id} follows the Nash chart, with clear spots and both answers`, () => {
      let plays = 0
      for (const ex of exercises(id)) {
        if (ex.kind !== 'choice') throw new Error('expected a decision')
        const f = freq(heroClass(ex), stackOf(ex))
        expect(f >= 0.9 || f <= 0.1).toBe(true)
        expect(ex.answer === 1).toBe(f >= 0.5)
        // The explanation states exactly the stacks the chart plays the hand at.
        const where = stackRangesText(
          playedStacks(heroClass(ex), id === 'sb-push' ? 'push' : 'call'),
        )
        expect(ex.solution.some((st) => st.text.includes(where))).toBe(true)
        if (ex.answer === 1) plays++
      }
      expect(plays / SEEDS).toBeGreaterThan(0.3)
      expect(plays / SEEDS).toBeLessThan(0.7)
    })
  }
})
