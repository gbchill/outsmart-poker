import { describe, expect, it } from 'vitest'
import { choose } from './equity.ts'
import {
  hitProbability,
  oddsAgainstToProbability,
  potOddsRatio,
  probabilityToOddsAgainst,
  requiredEquity,
  ruleOf2And4,
  unseenCards,
} from './odds.ts'

describe('pot odds', () => {
  it('computes the break-even equity for a call', () => {
    expect(requiredEquity(100, 50)).toBeCloseTo(0.25)
    expect(requiredEquity(100, 100)).toBeCloseTo(1 / 3)
    expect(requiredEquity(90, 30)).toBeCloseTo(0.2) // a third-pot bet
  })

  it('expresses pot odds as x : 1', () => {
    expect(potOddsRatio(100, 50)).toBe(3)
    expect(potOddsRatio(100, 100)).toBe(2)
  })

  it('converts between odds-against and probability', () => {
    expect(oddsAgainstToProbability(4)).toBeCloseTo(0.2)
    expect(probabilityToOddsAgainst(0.2)).toBeCloseTo(4)
    for (const p of [0.1, 0.25, 0.4])
      expect(oddsAgainstToProbability(probabilityToOddsAgainst(p))).toBeCloseTo(p)
  })

  it('matches requiredEquity with the ratio form', () => {
    for (const [pot, bet] of [
      [100, 50],
      [60, 45],
      [200, 300],
    ] as const) {
      expect(oddsAgainstToProbability(potOddsRatio(pot, bet))).toBeCloseTo(requiredEquity(pot, bet))
    }
  })
})

describe('hitting outs', () => {
  it('knows the unseen card counts', () => {
    expect(unseenCards(3)).toBe(47)
    expect(unseenCards(4)).toBe(46)
  })

  it('computes exact one- and two-card odds', () => {
    expect(hitProbability(9, 46, 1)).toBeCloseTo(9 / 46)
    expect(hitProbability(9, 47, 2)).toBeCloseTo(0.3497, 4)
    expect(hitProbability(15, 47, 2)).toBeCloseTo(0.5412, 4)
    expect(hitProbability(0, 47, 2)).toBe(0)
  })

  it('matches brute-force enumeration of two-card runouts', () => {
    for (let outs = 1; outs <= 20; outs++) {
      let hits = 0
      for (let a = 0; a < 47; a++) for (let b = a + 1; b < 47; b++) if (a < outs || b < outs) hits++
      expect(hitProbability(outs, 47, 2)).toBeCloseTo(hits / choose(47, 2), 12)
    }
  })

  it('applies the rule of 2 and 4', () => {
    expect(ruleOf2And4(9, 1)).toBeCloseTo(0.18)
    expect(ruleOf2And4(9, 2)).toBeCloseTo(0.36)
    expect(ruleOf2And4(15, 2)).toBeCloseTo(0.6)
    expect(ruleOf2And4(15, 2, true)).toBeCloseTo(0.53)
    expect(ruleOf2And4(8, 2, true)).toBeCloseTo(0.32)
  })
})
