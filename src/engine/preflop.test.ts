import { describe, expect, it } from 'vitest'
import { FULL_DECK, parseCards, rankOf, suitOf, type Card } from './cards.ts'
import { TOTAL_COMBOS } from './combos.ts'
import {
  FLOPS,
  VILLAIN_HANDS,
  flushDrawOnFlopChance,
  flushOnFlopChance,
  oneIn,
  pairOnFlopChance,
  pocketPairChance,
  setOnFlopChance,
  specificPairChance,
  specificUnpairedChance,
  suitedChance,
  villainPairChance,
} from './preflop.ts'

/** Every two-card hand from the deck, minus dead cards. */
function hands(dead: readonly Card[] = []): [Card, Card][] {
  const live = FULL_DECK.filter((c) => !dead.includes(c))
  const out: [Card, Card][] = []
  for (let i = 0; i < live.length; i++)
    for (let j = i + 1; j < live.length; j++) out.push([live[i]!, live[j]!])
  return out
}

/** Share of all flops (from the 50 unseen cards) that satisfy the test. */
function flopShare(hole: readonly Card[], test: (flop: Card[]) => boolean): number {
  const live = FULL_DECK.filter((c) => !hole.includes(c))
  let hits = 0
  let total = 0
  for (let a = 0; a < live.length; a++)
    for (let b = a + 1; b < live.length; b++)
      for (let c = b + 1; c < live.length; c++) {
        total++
        if (test([live[a]!, live[b]!, live[c]!])) hits++
      }
  expect(total).toBe(FLOPS)
  return hits / total
}

describe('preflop odds match brute-force counting', () => {
  it('counts starting hands', () => {
    const all = hands()
    expect(all).toHaveLength(TOTAL_COMBOS)
    const pairs = all.filter(([a, b]) => rankOf(a) === rankOf(b)).length
    const suited = all.filter(([a, b]) => suitOf(a) === suitOf(b)).length
    const aces = all.filter(([a, b]) => rankOf(a) === 12 && rankOf(b) === 12).length
    const ak = all.filter(
      ([a, b]) => (rankOf(a) === 12 && rankOf(b) === 11) || (rankOf(a) === 11 && rankOf(b) === 12),
    )
    expect(pocketPairChance()).toBeCloseTo(pairs / TOTAL_COMBOS, 12)
    expect(suitedChance()).toBeCloseTo(suited / TOTAL_COMBOS, 12)
    expect(specificPairChance()).toBeCloseTo(aces / TOTAL_COMBOS, 12)
    expect(specificUnpairedChance('any')).toBeCloseTo(ak.length / TOTAL_COMBOS, 12)
    const akSuited = ak.filter(([a, b]) => suitOf(a) === suitOf(b)).length
    expect(specificUnpairedChance('suited')).toBeCloseTo(akSuited / TOTAL_COMBOS, 12)
    expect(specificUnpairedChance('offsuit')).toBeCloseTo((ak.length - akSuited) / TOTAL_COMBOS, 12)
  })

  it('gives the numbers players quote', () => {
    expect(oneIn(pocketPairChance())).toBeCloseTo(17, 6)
    expect(oneIn(specificPairChance())).toBeCloseTo(221, 6)
    expect(suitedChance()).toBeCloseTo(0.2353, 4)
    expect(setOnFlopChance()).toBeCloseTo(0.1176, 4)
  })

  it('counts flops for a pocket pair', () => {
    const hole = parseCards('7c 7d')
    const share = flopShare(hole, (flop) => flop.some((c) => rankOf(c) === 5))
    expect(setOnFlopChance()).toBeCloseTo(share, 12)
  })

  it('counts flops for suited cards', () => {
    const hole = parseCards('Ah Kh')
    const hearts = (flop: Card[]) => flop.filter((c) => suitOf(c) === 2).length
    expect(flushOnFlopChance()).toBeCloseTo(
      flopShare(hole, (f) => hearts(f) === 3),
      12,
    )
    expect(flushDrawOnFlopChance()).toBeCloseTo(
      flopShare(hole, (f) => hearts(f) === 2),
      12,
    )
    expect(pairOnFlopChance()).toBeCloseTo(
      flopShare(hole, (f) => f.some((c) => rankOf(c) === 12 || rankOf(c) === 11)),
      12,
    )
  })

  it('counts villain pairs behind hero’s blockers', () => {
    for (const [heroText, blocked] of [
      ['Kd Qc', 0],
      ['As Kd', 1],
      ['As Ad', 2],
    ] as const) {
      const hero = parseCards(heroText)
      const villain = hands(hero)
      expect(villain).toHaveLength(VILLAIN_HANDS)
      const aces = villain.filter(([a, b]) => rankOf(a) === 12 && rankOf(b) === 12).length
      expect(villainPairChance(blocked)).toBeCloseTo(aces / VILLAIN_HANDS, 12)
    }
  })
})
