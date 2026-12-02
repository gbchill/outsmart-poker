import { describe, expect, it } from 'vitest'
import { assertDistinct, parseCards } from '../../engine/cards.ts'
import {
  CATEGORY_NAMES,
  Category,
  FIVE_CARD_COUNTS,
  FIVE_CARD_HANDS,
  categoryOf,
  evaluate,
} from '../../engine/evaluator.ts'
import { HAND_RANKINGS, WHAT_IT_IS, madeCards, oneInFive } from './hand-rankings.ts'

describe('hand rankings chart', () => {
  it('shows an example the engine agrees with for every hand', () => {
    for (const hand of HAND_RANKINGS) {
      expect(hand.example).toHaveLength(5)
      expect(() => assertDistinct(hand.example)).not.toThrow()
      expect(categoryOf(evaluate(hand.example)), hand.name).toBe(hand.category)
      expect(hand.name).toBe(CATEGORY_NAMES[hand.category])
      expect(hand.detail).toBe(WHAT_IT_IS[hand.category])
    }
  })

  it('lists all nine kinds of hand, strongest first', () => {
    expect(HAND_RANKINGS.map((h) => h.category)).toEqual([8, 7, 6, 5, 4, 3, 2, 1, 0])
    expect(new Set(HAND_RANKINGS.map((h) => h.category)).size).toBe(Object.keys(Category).length)
    const values = HAND_RANKINGS.map((h) => evaluate(h.example))
    for (let i = 1; i < values.length; i++) expect(values[i]!).toBeLessThan(values[i - 1]!)
  })

  it('opens with a royal flush', () => {
    const top = HAND_RANKINGS[0]!
    expect(top.example).toEqual(parseCards('As Ks Qs Js Ts'))
    expect(top.detail).toContain('royal flush')
  })

  it('keeps the short rules short enough for one phone row', () => {
    // The text column beside five small cards is about 140px wide: two lines of 12px type.
    for (const hand of HAND_RANKINGS) expect(hand.rule.length, hand.name).toBeLessThanOrEqual(28)
  })

  it('is ordered by rarity: the rarer the hand in five cards, the higher it ranks', () => {
    const counts = HAND_RANKINGS.map((h) => FIVE_CARD_COUNTS[h.category])
    for (let i = 1; i < counts.length; i++) expect(counts[i]!).toBeGreaterThan(counts[i - 1]!)
    expect(counts.reduce((s, n) => s + n, 0)).toBe(FIVE_CARD_HANDS)
  })
})

describe('oneInFive', () => {
  it('says how often five cards make each hand', () => {
    expect(HAND_RANKINGS.map((h) => oneInFive(h.category))).toEqual([
      '1 in 64,974',
      '1 in 4,165',
      '1 in 694',
      '1 in 509',
      '1 in 255',
      '1 in 47',
      '1 in 21',
      '1 in 2.4',
      '1 in 2',
    ])
  })
})

describe('madeCards', () => {
  const made = (text: string) => madeCards(parseCards(text))

  it('picks the cards that make the hand and leaves the kickers', () => {
    expect(HAND_RANKINGS.map((h) => madeCards(h.example).length)).toEqual([
      5, 4, 5, 5, 5, 3, 4, 2, 1,
    ])
    expect(made('9c 9d 9h 9s Kd')).toEqual(parseCards('9c 9d 9h 9s'))
    expect(made('7c 7d 7s Kh 4c')).toEqual(parseCards('7c 7d 7s'))
    expect(made('Jc Js 4d 4h Ac')).toEqual(parseCards('Jc Js 4d 4h'))
    expect(made('Tc Th Ks 8d 3c')).toEqual(parseCards('Tc Th'))
  })

  it('keeps only the top card when nothing connects, wherever it sits', () => {
    expect(made('Ad Jc 8s 6h 2c')).toEqual(parseCards('Ad'))
    expect(made('2c 6h Kd 8s Jc')).toEqual(parseCards('Kd'))
  })

  it('uses all five for straights, flushes and full houses, the wheel included', () => {
    expect(made('5c 4d 3s 2h Ac')).toHaveLength(5)
    expect(made('Ah Jh 8h 5h 2h')).toHaveLength(5)
    expect(made('Qc Qd Qs 7h 7s')).toHaveLength(5)
  })
})
