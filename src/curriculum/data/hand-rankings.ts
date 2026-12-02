import { parseCards, rankOf, type Card } from '../../engine/cards.ts'
import {
  CATEGORY_NAMES,
  Category,
  FIVE_CARD_COUNTS,
  FIVE_CARD_HANDS,
  categoryOf,
  evaluate,
} from '../../engine/evaluator.ts'

/*
 * The hand-rankings reference: the nine kinds of hand, strongest first, each
 * with its rule and an example. It is shown as a chart in lessons and under
 * Tools, and the lesson explanations use the same sentences.
 */

/** What makes each kind of hand, as a full sentence. */
export const WHAT_IT_IS: Readonly<Record<Category, string>> = {
  0: 'No pair, no five in a row and no five of one suit, so only the highest card counts.',
  1: 'Two cards of the same rank.',
  2: 'Two different pairs, plus a kicker.',
  3: 'Three cards of the same rank.',
  4: 'Five ranks in a row. The ace can also play low: A-2-3-4-5.',
  5: 'Five cards of one suit, not in a row.',
  6: 'Three of one rank plus a pair of another.',
  7: 'All four cards of one rank.',
  8: 'Five in a row, all of one suit. The ace-high one is a royal flush.',
}

export interface HandRanking {
  category: Category
  name: string
  /** A handful of words, for the chart. */
  rule: string
  /** The full sentence the lessons use. */
  detail: string
  /** Five cards that make exactly this hand. */
  example: readonly Card[]
}

const ranking = (category: Category, rule: string, example: string): HandRanking => ({
  category,
  name: CATEGORY_NAMES[category],
  rule,
  detail: WHAT_IT_IS[category],
  example: parseCards(example),
})

/** Every kind of hand, strongest first. */
export const HAND_RANKINGS: readonly HandRanking[] = [
  ranking(Category.StraightFlush, 'Five in a row, one suit', 'As Ks Qs Js Ts'),
  ranking(Category.Quads, 'Four of one rank', '9c 9d 9h 9s Kd'),
  ranking(Category.FullHouse, 'Three of a kind + a pair', 'Qc Qd Qs 7h 7s'),
  ranking(Category.Flush, 'Five of one suit', 'Ah Jh 8h 5h 2h'),
  ranking(Category.Straight, 'Five in a row', '9c 8d 7s 6h 5c'),
  ranking(Category.Trips, 'Three of one rank', '7c 7d 7s Kh 4c'),
  ranking(Category.TwoPair, 'Two different pairs', 'Jc Js 4d 4h Ac'),
  ranking(Category.Pair, 'Two of one rank', 'Tc Th Ks 8d 3c'),
  ranking(Category.HighCard, 'None of the above', 'Ad Jc 8s 6h 2c'),
]

/**
 * The cards of a five-card hand that make it what it is: the pair, the
 * three of a kind, all five of a straight or flush, or just the top card
 * when nothing connects. The rest are kickers.
 */
export function madeCards(cards: readonly Card[]): Card[] {
  const category = categoryOf(evaluate(cards))
  if (category === Category.HighCard) {
    return [cards.reduce((top, card) => (rankOf(card) > rankOf(top) ? card : top))]
  }
  const matched = cards.filter((card) =>
    cards.some((o) => o !== card && rankOf(o) === rankOf(card)),
  )
  const usesAllFive =
    category === Category.Straight ||
    category === Category.Flush ||
    category === Category.FullHouse ||
    category === Category.StraightFlush
  return usesAllFive ? [...cards] : matched
}

/** What decides a tie, in one line: shown under the chart wherever it appears. */
export const TIE_RULE =
  'Same kind of hand? Higher cards win, then the leftover cards (kickers). Suits never break a tie.'

/** "1 in 694": how often five cards make a hand. One decimal below 10, so a pair reads "1 in 2.4". */
export function oneInFive(category: Category): string {
  const n = FIVE_CARD_HANDS / FIVE_CARD_COUNTS[category]
  const text = n < 10 ? String(Number(n.toFixed(1))) : Math.round(n).toLocaleString('en-US')
  return `1 in ${text}`
}
