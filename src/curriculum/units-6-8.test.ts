import { describe, expect, it } from 'vitest'
import { FULL_DECK, RANK_CHARS, parseCards, rankOf, suitOf, type Card } from '../engine/cards.ts'
import { comboCount } from '../engine/combos.ts'
import {
  evBluff,
  evCall,
  evSemiBluff,
  impliedOddsNeeded,
  semiBluffBreakEvenFold,
} from '../engine/ev.ts'
import { Category, categoryOf, evaluate } from '../engine/evaluator.ts'
import { hitProbability, requiredEquity } from '../engine/odds.ts'
import { drawOuts } from '../engine/outs.ts'
import { isNumericCorrect } from './answers.ts'
import { makeExercise } from './lesson.ts'
import type { Exercise, NumericExercise } from './types.ts'
import { findSkill } from './units.ts'

const SEEDS = 200
const skill = (id: string) => findSkill(id)!.skill

function* exercises(id: string, seeds = SEEDS): Generator<Exercise> {
  for (let seed = 1; seed <= seeds; seed++) yield makeExercise(skill(id), seed * 104729, seed % 5)
}

function visible(ex: Exercise): Card[] {
  const t = ex.table
  if (!t) return []
  return [...(t.hero ?? []), ...(Array.isArray(t.villain) ? t.villain : []), ...(t.board ?? [])]
}

const pctIn = (text: string, re: RegExp) => Number(re.exec(text)![1]) / 100
const close = (a: number, b: number, eps = 0.011) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(eps)

/** Outs for every draw the EV unit deals: cards that make a straight or better. */
const outsOf = (ex: Exercise) =>
  drawOuts(ex.table!.hero!, ex.table!.board!, Category.Straight).outs.length

/**
 * Brute force: every two-card hand from the unseen cards that matches a
 * label like "AA", "AKs", "AKo" or "AK". Independent of engine/combos.ts.
 */
function bruteCombos(label: string, dead: readonly Card[]): Card[][] {
  const hi = RANK_CHARS.indexOf(label[0]!)
  const lo = RANK_CHARS.indexOf(label[1]!)
  const suffix = label[2]
  const live = FULL_DECK.filter((c) => !dead.includes(c))
  const out: Card[][] = []
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) {
      const [a, b] = [live[i]!, live[j]!]
      const ranks = [rankOf(a), rankOf(b)].sort((x, y) => y - x)
      if (ranks[0] !== hi || ranks[1] !== lo) continue
      const suited = suitOf(a) === suitOf(b)
      if (suffix === 's' && !suited) continue
      if (suffix === 'o' && suited) continue
      out.push([a, b])
    }
  return out
}

describe('unit 6: expected value, recomputed', () => {
  it('EV of a call', () => {
    for (const ex of exercises('ev-call')) {
      const { pot, villainBet } = ex.table!
      const eq = ex.table!.hero ? outsOf(ex) / 46 : pctIn(ex.context!, /equity is ([\d.]+)%/)
      expect(ex.kind).toBe('numeric')
      close((ex as NumericExercise).answer, evCall(pot!, villainBet!, eq))
    }
  })

  it('bluff EV and the break-even fold rate', () => {
    for (const ex of exercises('bluff-ev')) {
      const { pot, heroBet, hero, board } = ex.table!
      expect(categoryOf(evaluate([...hero!, ...board!]))).toBe(Category.HighCard)
      const answer = (ex as NumericExercise).answer
      if (ex.prompt.includes('folds **')) {
        close(answer, evBluff(pot!, heroBet!, pctIn(ex.prompt, /folds \*\*([\d.]+)%/)))
      } else {
        close(answer, (heroBet! / (pot! + heroBet!)) * 100, 0.051)
      }
    }
  })

  it('implied odds, as an amount and as a decision', () => {
    let decisions = 0
    for (const ex of exercises('implied-odds')) {
      const { pot, villainBet } = ex.table!
      const outs = outsOf(ex)
      const needed = impliedOddsNeeded(pot!, villainBet!, outs / 46)
      expect(needed).toBeGreaterThan(0)
      if (ex.kind === 'choice') {
        decisions++
        const behind = Number(/\*\*\$([\d,]+)\*\*/.exec(ex.prompt)![1]!.replace(/,/g, ''))
        expect(ex.answer === 1).toBe(behind >= needed)
        // Never a coin flip.
        expect(Math.abs(behind / needed - 1)).toBeGreaterThan(0.2)
      } else {
        close((ex as NumericExercise).answer, needed)
      }
    }
    expect(decisions).toBeGreaterThan(20)
  })

  it('semi-bluff EV and break-even folds', () => {
    for (const ex of exercises('semi-bluff')) {
      const { pot, heroBet, board } = ex.table!
      const outs = outsOf(ex)
      const eq = board!.length === 3 ? hitProbability(outs, 47, 2) : outs / 46
      const answer = (ex as NumericExercise).answer
      if (ex.prompt.includes('folds **')) {
        close(answer, evSemiBluff(pot!, heroBet!, pctIn(ex.prompt, /folds \*\*([\d.]+)%/), eq))
      } else {
        close(answer, semiBluffBreakEvenFold(pot!, heroBet!, eq) * 100, 0.051)
      }
    }
  })
})

describe('unit 7: combinatorics, recomputed by brute force', () => {
  it('combos and blockers match a count of every possible villain hand', () => {
    for (const id of ['combos', 'blockers']) {
      for (const ex of exercises(id)) {
        const n = ex as NumericExercise
        const single = /\*\*([2-9TJQKA]{2}[so]?)\*\*/.exec(ex.prompt)
        const labels = single
          ? [single[1]!]
          : /4-bets (.*)\./.exec(ex.context!)![1]!.split(/, | or /)
        const count = labels.reduce((s, l) => s + bruteCombos(l, visible(ex)).length, 0)
        expect(n.answer).toBe(count)
        expect(isNumericCorrect(String(count), n)).toBe(true)
      }
    }
  })

  it('preflop odds label the answer they ask for', () => {
    for (const ex of exercises('preflop-odds')) {
      if (ex.kind === 'choice') {
        expect(ex.answerLabel.startsWith(ex.options[ex.answer]!)).toBe(true)
        expect(new Set(ex.options).size).toBe(4)
      } else {
        expect(ex.answerLabel.startsWith(`${(ex as NumericExercise).answer}%`)).toBe(true)
      }
    }
  })

  it('value-versus-bluff decisions follow the combo count, and both answers come up', () => {
    let calls = 0
    for (const ex of exercises('value-bluff-combos')) {
      if (ex.kind !== 'choice') throw new Error('expected a decision')
      const { hero, board, pot, villainBet } = ex.table!
      const dead = visible(ex)
      const heroValue = evaluate([...hero!, ...board!])
      const [, valueText, bluffText] = /value \((.*)\) and bluffs \((.*)\)/.exec(ex.context!)!
      const value = valueText!.split(', ').flatMap((l) => bruteCombos(l, dead))
      const bluffs = bluffText!.split(', ').flatMap((l) => bruteCombos(l, dead))
      for (const v of value) expect(evaluate([...v, ...board!])).toBeGreaterThan(heroValue)
      for (const b of bluffs) expect(evaluate([...b, ...board!])).toBeLessThan(heroValue)
      const share = bluffs.length / (value.length + bluffs.length)
      const req = requiredEquity(pot!, villainBet!)
      expect(Math.abs(share - req)).toBeGreaterThanOrEqual(0.05)
      expect(ex.answer === 1).toBe(share > req)
      if (ex.answer === 1) calls++
    }
    expect(calls / SEEDS).toBeGreaterThan(0.3)
    expect(calls / SEEDS).toBeLessThan(0.7)
  })
})

describe('unit 8: bet sizing, recomputed', () => {
  it('alpha, MDF and the value-to-bluff ratio', () => {
    for (const ex of exercises('alpha')) {
      if (ex.kind !== 'numeric') continue
      const { pot, heroBet } = ex.table!
      close(ex.answer, (heroBet! / (pot! + heroBet!)) * 100, 0.051)
    }
    for (const ex of exercises('mdf')) {
      if (ex.kind !== 'numeric') continue
      const { pot, villainBet } = ex.table!
      const mdf = pot! / (pot! + villainBet!)
      if (ex.unit === 'combos') {
        const range = Number(/range here is (\d+) combos/.exec(ex.context!)![1])
        expect(Math.abs(ex.answer - mdf * range)).toBeLessThanOrEqual(0.5)
      } else close(ex.answer, mdf * 100, 0.051)
    }
    for (const ex of exercises('value-bluff-ratio')) {
      if (ex.kind !== 'numeric') continue
      const { pot, heroBet } = ex.table!
      if (ex.unit === 'ratio') close(ex.answer, (pot! + heroBet!) / heroBet!, 0.006)
      else close(ex.answer, (heroBet! / (pot! + 2 * heroBet!)) * 100, 0.051)
    }
  })

  it('multiple-choice sizes have exactly one right answer', () => {
    for (const id of ['alpha', 'mdf', 'value-bluff-ratio']) {
      for (let seed = 1; seed <= 60; seed++) {
        const ex = makeExercise(skill(id), seed, 0)
        if (ex.kind !== 'choice') throw new Error('tier 0 is multiple choice')
        expect(new Set(ex.options).size).toBe(4)
        expect(ex.options[ex.answer]).toBe(ex.answerLabel)
      }
    }
  })
})

describe('concept cards for units 6–8 teach the right numbers', () => {
  const c = parseCards
  it('matches the engine', () => {
    expect(evCall(100, 50, 0.3)).toBeCloseTo(10)
    expect(evCall(100, 50, 0.25)).toBeCloseTo(0)
    expect(categoryOf(evaluate(c('8h 7h Ah Kc 4h 2s Qd')))).toBe(Category.HighCard)
    expect(evBluff(100, 50, 0.5)).toBeCloseTo(25)
    expect(drawOuts(c('Ah Kh'), c('Qh 7h 2c 3s'), Category.Flush).outs).toHaveLength(9)
    expect(impliedOddsNeeded(100, 50, 9 / 46)).toBeCloseTo(55.56, 2)
    expect(drawOuts(c('Jh Th'), c('Ah 7h 2c'), Category.Straight).outs).toHaveLength(9)
    expect(Math.round(hitProbability(9, 47, 2) * 100)).toBe(35)
    expect(Math.round(evSemiBluff(100, 100, 0.4, hitProbability(9, 47, 2)))).toBe(43)
    expect(comboCount('AKs') + comboCount('AKo')).toBe(16)
    expect(comboCount('AKs', c('As 7d 2c')) + comboCount('AKo', c('As 7d 2c'))).toBe(12)
    expect(comboCount('AA', c('Ad Qc'))).toBe(3)
    expect(requiredEquity(100, 100)).toBeCloseTo(1 / 3)
  })
})
