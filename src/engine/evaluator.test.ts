import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { parseCards } from './cards.ts'
import {
  Category,
  DISTINCT_HAND_RANKS,
  FIVE_CARD_COUNTS,
  FIVE_CARD_HANDS,
  bestFive,
  categoryOf,
  decidingRank,
  describeHand,
  evaluate,
  partialCategory,
  straightHigh,
} from './evaluator.ts'
import { referenceEvaluate, referenceEvaluate5 } from './testing/reference-evaluator.ts'

const ev = (text: string) => evaluate(parseCards(text))

describe('evaluate: exhaustive 5-card check', () => {
  // Every one of the C(52,5) = 2,598,960 hands, compared with the textbook counts.
  const counts = new Array<number>(9).fill(0)
  const distinct = new Set<number>()
  const hand = new Uint8Array(5)
  for (let a = 0; a < 52; a++)
    for (let b = a + 1; b < 52; b++)
      for (let c = b + 1; c < 52; c++)
        for (let d = c + 1; d < 52; d++)
          for (let e = d + 1; e < 52; e++) {
            hand[0] = a
            hand[1] = b
            hand[2] = c
            hand[3] = d
            hand[4] = e
            const v = evaluate(hand, 5)
            counts[categoryOf(v)]!++
            distinct.add(v)
          }

  it('matches the known frequency of every category', () => {
    expect(counts).toEqual([
      1_302_540, // high card
      1_098_240, // pair
      123_552, // two pair
      54_912, // three of a kind
      10_200, // straight
      5_108, // flush
      3_744, // full house
      624, // four of a kind
      40, // straight flush (incl. 4 royal flushes)
    ])
    expect(counts.reduce((s, n) => s + n, 0)).toBe(2_598_960)
  })

  it('produces exactly 7,462 distinct hand ranks', () => {
    expect(distinct.size).toBe(7462)
  })

  it('publishes those counts for the hand-rankings chart', () => {
    expect(Object.values(FIVE_CARD_COUNTS)).toEqual(counts)
    expect(FIVE_CARD_HANDS).toBe(counts.reduce((s, n) => s + n, 0))
    expect(DISTINCT_HAND_RANKS).toBe(distinct.size)
  })
})

describe('evaluate: ordering', () => {
  it('ranks categories in the right order', () => {
    const ladder = [
      'As Kd 9h 7c 2s', // high card
      '2s 2d 9h 7c 4s', // pair
      '3s 3d 2h 2c 4s', // two pair
      '2s 2d 2h 7c 4s', // trips
      'As 2d 3h 4c 5s', // wheel straight
      '2s 7s 9s Js Ks', // flush
      '2s 2d 2h 3c 3s', // full house
      '2s 2d 2h 2c 3s', // quads
      'As 2s 3s 4s 5s', // steel wheel
    ].map(ev)
    for (let i = 1; i < ladder.length; i++) expect(ladder[i]!).toBeGreaterThan(ladder[i - 1]!)
  })

  it('handles the wheel and broadway', () => {
    expect(ev('As 2d 3h 4c 5s')).toBeLessThan(ev('2s 3d 4h 5c 6s'))
    expect(ev('Ts Jd Qh Kc As')).toBeGreaterThan(ev('9s Td Jh Qc Ks'))
    expect(straightHigh(0)).toBe(-1)
    expect(straightHigh(0b1_0000_0000_1111)).toBe(3) // A-2-3-4-5
  })

  it('breaks ties with kickers', () => {
    expect(ev('As Ad Kh 7c 2s')).toBeGreaterThan(ev('Ac Ah Qh Jc Ts'))
    expect(ev('Ks Kd 7h 7c As')).toBeGreaterThan(ev('Kh Kc 7s 7d Qs'))
    expect(ev('As Ad Kh 7c 2s')).toBe(ev('Ac Ah Kc 7d 2h'))
  })

  it('picks the best five from seven cards', () => {
    // Two trips → full house, trips over the higher pair
    expect(describeHand(ev('Ks Kd Kh 7c 7s 7d 2h'))).toBe('Full house, kings full of sevens')
    // Three pairs → best two pairs and the best remaining card as kicker
    expect(ev('As Ad Ks Kd Qs Qd 2c')).toBe(ev('As Ad Ks Kd Qh'))
    // Six-card straight uses the top five
    expect(describeHand(ev('2s 3d 4h 5c 6s 7d Kh'))).toBe('Straight, seven high')
    // Flush with six suited cards keeps the top five
    expect(describeHand(ev('2h 5h 8h Th Qh Ah Kd'))).toBe('Flush, ace high')
    expect(describeHand(ev('Th Jh Qh Kh Ah 2c 3d'))).toBe('Royal flush')
  })
})

describe('evaluate: cross-check against a reference implementation', () => {
  it('agrees on every 5-card hand category for random samples', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 51 }), { minLength: 5, maxLength: 5 }),
        (cards) => evaluate(cards) === referenceEvaluate5(cards),
      ),
      { numRuns: 20_000, seed: 1 },
    )
  })

  it('agrees on 100,000 random 7-card hands', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.integer({ min: 0, max: 51 }), { minLength: 7, maxLength: 7 }),
        (cards) => evaluate(cards) === referenceEvaluate(cards),
      ),
      { numRuns: 100_000, seed: 2 },
    )
  })
})

describe('helpers', () => {
  it('describes hands in plain English', () => {
    expect(describeHand(ev('Ks Kd 7h 7c 2s'))).toBe('Two pair, kings and sevens')
    expect(describeHand(ev('Qs Qd 9h 7c 2s'))).toBe('Pair of queens')
    expect(describeHand(ev('As Jd 9h 7c 2s'))).toBe('High card, ace')
    expect(describeHand(ev('As 2d 3h 4c 5s'))).toBe('Straight, five high')
    expect(describeHand(ev('9s 9d 9h 9c 2s'))).toBe('Four of a kind, nines')
  })

  it('names the first rank that separates two hands of the same kind', () => {
    // Same pair, the first kicker decides: the third card of the five.
    expect(decidingRank(ev('As Ad Kh 7c 2s'), ev('Ac Ah Qh Jc Ts'))).toEqual({
      index: 1,
      position: 3,
      winner: 11,
      loser: 10,
    })
    // Two pair: same pairs, the fifth card decides.
    expect(decidingRank(ev('Kh Kc 7s 7d Qs'), ev('Ks Kd 7h 7c As'))).toMatchObject({
      position: 5,
      winner: 12,
      loser: 10,
    })
    // Different pairs: the pair itself decides.
    expect(decidingRank(ev('Qs Qd 9h 7c 2s'), ev('Js Jd Ah Kc Qs'))).toMatchObject({
      index: 0,
      position: 1,
    })
    expect(decidingRank(ev('As Ad Kh 7c 2s'), ev('Ac Ah Kc 7d 2h'))).toBeNull()
    expect(decidingRank(ev('As Ad Kh 7c 2s'), ev('2s 2d 2h 7c 4s'))).toBeNull()
  })

  it('finds the five cards that play', () => {
    const { cards, value } = bestFive(parseCards('Ah Kh 2c 7h 9h Jh 3d'))
    expect(categoryOf(value)).toBe(Category.Flush)
    expect(cards).toHaveLength(5)
    expect(cards.sort()).toEqual(parseCards('Ah Kh 7h 9h Jh').sort())
  })

  it('reads the category of partial boards', () => {
    expect(partialCategory(parseCards('8s 8d 2c'))).toBe(Category.Pair)
    expect(partialCategory(parseCards('8s 8d 2c 2d'))).toBe(Category.TwoPair)
    expect(partialCategory(parseCards('8s 8d 8c 2d'))).toBe(Category.Trips)
    expect(partialCategory(parseCards('5h 6h 7h 8h'))).toBe(Category.HighCard)
    expect(partialCategory(parseCards('5h 6h 7h 8h 9h'))).toBe(Category.StraightFlush)
  })
})
