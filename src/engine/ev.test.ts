import { describe, expect, it } from 'vitest'
import {
  breakEvenFoldFrequency,
  evBluff,
  evCall,
  evSemiBluff,
  impliedOddsNeeded,
  minimumDefenseFrequency,
  optimalBluffShare,
  valueToBluffRatio,
} from './ev.ts'
import { requiredEquity } from './odds.ts'

describe('expected value', () => {
  it('is zero for a call at exactly the required equity', () => {
    expect(evCall(100, 50, requiredEquity(100, 50))).toBeCloseTo(0)
    expect(evCall(100, 50, 0.35)).toBeCloseTo(20) // 0.35 × 200 − 50
    expect(evCall(100, 50, 0.1)).toBeCloseTo(-30)
  })

  it('values a pure bluff', () => {
    expect(evBluff(100, 50, 0.5)).toBeCloseTo(25)
    expect(evBluff(100, 50, breakEvenFoldFrequency(100, 50))).toBeCloseTo(0)
  })

  it('relates alpha and MDF', () => {
    for (const [pot, bet] of [
      [100, 50],
      [100, 100],
      [60, 200],
    ] as const) {
      expect(breakEvenFoldFrequency(pot, bet) + minimumDefenseFrequency(pot, bet)).toBeCloseTo(1)
    }
    expect(minimumDefenseFrequency(100, 100)).toBeCloseTo(0.5)
  })

  it('makes a bluff-catcher indifferent at the optimal bluff share', () => {
    for (const [pot, bet] of [
      [100, 50],
      [100, 100],
      [100, 250],
    ] as const) {
      const share = optimalBluffShare(pot, bet)
      expect(evCall(pot, bet, share)).toBeCloseTo(0)
      expect(valueToBluffRatio(pot, bet)).toBeCloseTo((1 - share) / share)
    }
    expect(optimalBluffShare(100, 100)).toBeCloseTo(1 / 3)
    expect(valueToBluffRatio(100, 100)).toBeCloseTo(2)
  })

  it('computes implied odds', () => {
    expect(impliedOddsNeeded(100, 50, 0.2)).toBeCloseTo(50)
    expect(impliedOddsNeeded(100, 50, 0.4)).toBe(0)
    // With the implied amount added, the call breaks even.
    const extra = impliedOddsNeeded(100, 50, 0.18)
    expect(0.18 * (100 + 50 + extra) - 0.82 * 50).toBeCloseTo(0)
  })

  it('values a semi-bluff', () => {
    expect(evSemiBluff(100, 50, 0.5, 0.35)).toBeCloseTo(60)
    // Never folds: the bet becomes a call with equity, 0.35 × 200 − 50.
    expect(evSemiBluff(100, 50, 0, 0.35)).toBeCloseTo(evCall(100, 50, 0.35))
  })
})
