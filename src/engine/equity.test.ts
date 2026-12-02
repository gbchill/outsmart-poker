import { describe, expect, it } from 'vitest'
import { parseCards, type Card } from './cards.ts'
import { ALL_CLASSES, combosOf } from './combos.ts'
import {
  choose,
  equity,
  equityExact,
  equityMonteCarlo,
  exactBoardCount,
  type Hand,
} from './equity.ts'

const hand = (text: string) => parseCards(text) as unknown as Hand
const board = (text: string): Card[] => parseCards(text)

describe('choose', () => {
  it('computes binomial coefficients', () => {
    expect(choose(52, 2)).toBe(1326)
    expect(choose(48, 5)).toBe(1_712_304)
    expect(choose(47, 2)).toBe(1081)
    expect(choose(5, 6)).toBe(0)
  })
})

describe('equityExact', () => {
  it('enumerates every heads-up preflop board: AA vs KK ≈ 82%', () => {
    const result = equityExact([hand('As Ah'), hand('Kd Kc')])
    expect(result.samples).toBe(1_712_304)
    expect(result.exact).toBe(true)
    expect(result.players[0]!.equity).toBeGreaterThan(0.8)
    expect(result.players[0]!.equity).toBeLessThan(0.84)
    const total = result.players.reduce((s, p) => s + p.equity, 0)
    expect(total).toBeCloseTo(1, 10)
  })

  it('is symmetric when seats are swapped', () => {
    const flop = board('Jh 7h 2c')
    const a = equityExact([hand('Ah Kh'), hand('Qs Qd')], flop)
    const b = equityExact([hand('Qs Qd'), hand('Ah Kh')], flop)
    expect(a.players[0]!.equity).toBeCloseTo(b.players[1]!.equity, 12)
    expect(a.samples).toBe(990) // C(45, 2)
  })

  it('settles a complete board', () => {
    const river = board('Kh 9c 4d 3s 2h')
    const result = equityExact([hand('Ks Qd'), hand('Kd Jc')], river)
    expect(result.players.map((p) => p.equity)).toEqual([1, 0])
  })

  it('splits the pot when the board plays', () => {
    const royal = board('Ts Js Qs Ks As')
    const result = equityExact([hand('2c 3d'), hand('4h 5h')], royal)
    expect(result.players.map((p) => p.tie)).toEqual([1, 1])
    expect(result.players.map((p) => p.equity)).toEqual([0.5, 0.5])
  })

  it('handles three players and splits ties fairly', () => {
    const result = equityExact([hand('As Ks'), hand('Ad Kd'), hand('7c 7h')], board('Qh Jc 2s 3d'))
    const total = result.players.reduce((s, p) => s + p.equity, 0)
    expect(total).toBeCloseTo(1, 10)
    expect(result.players[0]!.equity).toBeCloseTo(result.players[1]!.equity, 10)
  })

  it('rejects duplicate cards', () => {
    expect(() => equityExact([hand('As Ks'), hand('As Kd')])).toThrow(/Duplicate/)
  })
})

describe('equityMonteCarlo', () => {
  it('agrees with exact enumeration within its standard error', () => {
    const flop = board('Jh 7h 2c')
    const exact = equityExact([hand('Ah Kh'), hand('Qs Qd')], flop)
    const mc = equityMonteCarlo([[hand('Ah Kh')], [hand('Qs Qd')]], flop, {
      samples: 60_000,
      seed: 3,
    })
    const diff = Math.abs(mc.players[0]!.equity - exact.players[0]!.equity)
    expect(diff).toBeLessThan(4 * mc.stdError[0]!)
    expect(mc.stdError[0]!).toBeGreaterThan(0)
  })

  it('handles a range: AA vs a random hand ≈ 85%', () => {
    const anyHand = ALL_CLASSES.flatMap((cls) => combosOf(cls))
    const mc = equityMonteCarlo([[hand('As Ah')], anyHand], [], { samples: 60_000, seed: 11 })
    expect(mc.players[0]!.equity).toBeGreaterThan(0.835)
    expect(mc.players[0]!.equity).toBeLessThan(0.87)
  })

  it('is reproducible for a seed', () => {
    const run = () =>
      equityMonteCarlo([[hand('Ah Kh')], [hand('Qs Qd')]], [], { samples: 2_000, seed: 5 })
    expect(run().players[0]!.equity).toBe(run().players[0]!.equity)
  })
})

describe('equity', () => {
  it('chooses exact enumeration when it is cheap enough', () => {
    expect(exactBoardCount(2, 3)).toBe(990)
    expect(equity([hand('Ah Kh'), hand('Qs Qd')], board('Jh 7h 2c')).exact).toBe(true)
  })

  it('falls back to Monte Carlo for big enumerations', () => {
    const result = equity([hand('Ah Kh'), hand('Qs Qd')], [], {
      maxExactBoards: 1000,
      samples: 5000,
    })
    expect(result.exact).toBe(false)
    expect(result.samples).toBe(5000)
  })
})
