import { RANK_NAMES, RANK_NAMES_PLURAL, type Card } from './cards.ts'

/**
 * Hand categories, weakest to strongest. The numeric value is the top bits of
 * every evaluated hand, so categories compare correctly as plain integers.
 */
export const Category = {
  HighCard: 0,
  Pair: 1,
  TwoPair: 2,
  Trips: 3,
  Straight: 4,
  Flush: 5,
  FullHouse: 6,
  Quads: 7,
  StraightFlush: 8,
} as const
export type Category = (typeof Category)[keyof typeof Category]

export const CATEGORY_NAMES: Readonly<Record<Category, string>> = {
  0: 'High card',
  1: 'Pair',
  2: 'Two pair',
  3: 'Three of a kind',
  4: 'Straight',
  5: 'Flush',
  6: 'Full house',
  7: 'Four of a kind',
  8: 'Straight flush',
}

/** Every five-card hand: C(52, 5). */
export const FIVE_CARD_HANDS = 2_598_960

/**
 * How many of those hands make each category. The rarer the hand, the higher
 * it ranks; evaluator.test.ts counts them all and compares.
 */
export const FIVE_CARD_COUNTS: Readonly<Record<Category, number>> = {
  0: 1_302_540,
  1: 1_098_240,
  2: 123_552,
  3: 54_912,
  4: 10_200,
  5: 5_108,
  6: 3_744,
  7: 624,
  8: 40, // four of them royal flushes
}

/** Different strengths a five-card hand can have, ties counted once. */
export const DISTINCT_HAND_RANKS = 7_462

/*
 * A hand value is one integer: `category << 20 | r1 << 16 | r2 << 12 | … | r5`.
 * The r-nibbles hold the ranks that break ties, most important first, so a
 * bigger number is always a better hand and equal numbers are exact ties.
 */
const CATEGORY_SHIFT = 20

// Scratch buffers reused by every call: evaluation never allocates.
const rankCounts = new Uint8Array(13)
const suitMasks = new Int32Array(4)
const suitCounts = new Uint8Array(4)

/**
 * Evaluate the best 5-card hand from 5, 6 or 7 cards.
 * `cards` can be any array-like (a typed array in hot loops).
 */
export function evaluate(cards: ArrayLike<Card>, length: number = cards.length): number {
  rankCounts.fill(0)
  suitMasks.fill(0)
  suitCounts.fill(0)
  let rankMask = 0

  for (let i = 0; i < length; i++) {
    const card = cards[i]!
    const rank = card >> 2
    const suit = card & 3
    rankCounts[rank]!++
    suitMasks[suit]! |= 1 << rank
    suitCounts[suit]!++
    rankMask |= 1 << rank
  }

  // With 7 cards a flush can't coexist with quads or a full house, so
  // checking it first is safe and skips the rest of the work.
  for (let suit = 0; suit < 4; suit++) {
    if (suitCounts[suit]! >= 5) {
      const mask = suitMasks[suit]!
      const high = straightHigh(mask)
      if (high >= 0) return (Category.StraightFlush << CATEGORY_SHIFT) | (high << 16)
      return (Category.Flush << CATEGORY_SHIFT) | packTop(mask, 5, 16)
    }
  }

  let quad = -1
  let trip = -1
  let trip2 = -1
  let pair = -1
  let pair2 = -1
  for (let rank = 12; rank >= 0; rank--) {
    const n = rankCounts[rank]!
    if (n === 4) quad = rank
    else if (n === 3) {
      if (trip < 0) trip = rank
      else if (trip2 < 0) trip2 = rank
    } else if (n === 2) {
      if (pair < 0) pair = rank
      else if (pair2 < 0) pair2 = rank
    }
  }

  if (quad >= 0) {
    return (
      (Category.Quads << CATEGORY_SHIFT) | (quad << 16) | packTop(rankMask & ~(1 << quad), 1, 12)
    )
  }
  if (trip >= 0 && (trip2 >= 0 || pair >= 0)) {
    const filler = trip2 > pair ? trip2 : pair
    return (Category.FullHouse << CATEGORY_SHIFT) | (trip << 16) | (filler << 12)
  }
  const high = straightHigh(rankMask)
  if (high >= 0) return (Category.Straight << CATEGORY_SHIFT) | (high << 16)
  if (trip >= 0) {
    return (
      (Category.Trips << CATEGORY_SHIFT) | (trip << 16) | packTop(rankMask & ~(1 << trip), 2, 12)
    )
  }
  if (pair2 >= 0) {
    return (
      (Category.TwoPair << CATEGORY_SHIFT) |
      (pair << 16) |
      (pair2 << 12) |
      packTop(rankMask & ~(1 << pair) & ~(1 << pair2), 1, 8)
    )
  }
  if (pair >= 0) {
    return (
      (Category.Pair << CATEGORY_SHIFT) | (pair << 16) | packTop(rankMask & ~(1 << pair), 3, 12)
    )
  }
  return packTop(rankMask, 5, 16)
}

/** Top `count` ranks present in `mask`, packed as nibbles starting at `shift`. */
function packTop(mask: number, count: number, shift: number): number {
  let value = 0
  for (let rank = 12; rank >= 0 && count > 0; rank--) {
    if (mask & (1 << rank)) {
      value |= rank << shift
      shift -= 4
      count--
    }
  }
  return value
}

/**
 * Highest straight in a 13-bit rank mask, as the rank of its top card
 * (3 = the five-high "wheel"), or -1 if there is none.
 */
export function straightHigh(mask: number): number {
  // Shift up one bit and copy the ace into bit 0 so A-2-3-4-5 is found too.
  const m = (mask << 1) | ((mask >> 12) & 1)
  const runs = m & (m >> 1) & (m >> 2) & (m >> 3) & (m >> 4)
  if (runs === 0) return -1
  return 31 - Math.clz32(runs) + 3
}

export const categoryOf = (value: number): Category => (value >> CATEGORY_SHIFT) as Category

/** Ranks stored in a hand value, most significant first (five entries). */
export function tiebreakRanks(value: number): number[] {
  return [16, 12, 8, 4, 0].map((shift) => (value >> shift) & 15)
}

const rankWord = (rank: number) => RANK_NAMES[rank]!.toLowerCase()
const ranksWord = (rank: number) => RANK_NAMES_PLURAL[rank]!.toLowerCase()

/** "Two pair, kings and sevens", "Flush, ace high", "Straight, five high"… */
export function describeHand(value: number): string {
  const category = categoryOf(value)
  const [a, b] = tiebreakRanks(value) as [number, number]
  switch (category) {
    case Category.StraightFlush:
      return a === 12 ? 'Royal flush' : `Straight flush, ${rankWord(a)} high`
    case Category.Quads:
      return `Four of a kind, ${ranksWord(a)}`
    case Category.FullHouse:
      return `Full house, ${ranksWord(a)} full of ${ranksWord(b)}`
    case Category.Flush:
      return `Flush, ${rankWord(a)} high`
    case Category.Straight:
      return `Straight, ${rankWord(a)} high`
    case Category.Trips:
      return `Three of a kind, ${ranksWord(a)}`
    case Category.TwoPair:
      return `Two pair, ${ranksWord(a)} and ${ranksWord(b)}`
    case Category.Pair:
      return `Pair of ${ranksWord(a)}`
    default:
      return `High card, ${rankWord(a)}`
  }
}

/** How many of a category's five cards each tie-break rank stands for, in order. */
const TIEBREAK_SHAPE: Readonly<Record<Category, readonly number[]>> = {
  0: [1, 1, 1, 1, 1],
  1: [2, 1, 1, 1],
  2: [2, 2, 1],
  3: [3, 1, 1],
  4: [5],
  5: [1, 1, 1, 1, 1],
  6: [3, 2],
  7: [4, 1],
  8: [5],
}

export interface Decider {
  /** Which tie-break rank differs first (0 = the hand's own main rank). */
  index: number
  /** Position of that card in the best five, 1–5. */
  position: number
  winner: number
  loser: number
}

/**
 * For two hands of the same category, the first rank that tells them apart,
 * or null when they are an exact tie or of different categories.
 */
export function decidingRank(a: number, b: number): Decider | null {
  if (a === b || categoryOf(a) !== categoryOf(b)) return null
  const shape = TIEBREAK_SHAPE[categoryOf(a)]
  const ra = tiebreakRanks(a)
  const rb = tiebreakRanks(b)
  let position = 1
  for (let i = 0; i < shape.length; i++) {
    if (ra[i] !== rb[i]) {
      const [winner, loser] = a > b ? [ra[i]!, rb[i]!] : [rb[i]!, ra[i]!]
      return { index: i, position, winner, loser }
    }
    position += shape[i]!
  }
  return null
}

/** The five cards that make the best hand (for highlighting in the UI). */
export function bestFive(cards: readonly Card[]): { value: number; cards: Card[] } {
  if (cards.length < 5) throw new Error('Need at least five cards')
  let best = -1
  let bestCards: Card[] = []
  const n = cards.length
  const pick = new Array<Card>(5)
  for (let a = 0; a < n; a++)
    for (let b = a + 1; b < n; b++)
      for (let c = b + 1; c < n; c++)
        for (let d = c + 1; d < n; d++)
          for (let e = d + 1; e < n; e++) {
            pick[0] = cards[a]!
            pick[1] = cards[b]!
            pick[2] = cards[c]!
            pick[3] = cards[d]!
            pick[4] = cards[e]!
            const v = evaluate(pick, 5)
            if (v > best) {
              best = v
              bestCards = pick.slice()
            }
          }
  return { value: best, cards: bestCards }
}

/**
 * Category made by the given cards alone, for any number of cards. With fewer
 * than five cards only pairs/trips/quads count (no straights or flushes).
 */
export function partialCategory(cards: readonly Card[]): Category {
  if (cards.length >= 5) return categoryOf(evaluate(cards))
  const counts = new Uint8Array(13)
  for (const c of cards) counts[c >> 2]!++
  let pairs = 0
  let max = 0
  for (const n of counts) {
    if (n >= 2) pairs += n === 2 ? 1 : 0
    if (n > max) max = n
  }
  if (max === 4) return Category.Quads
  if (max === 3) return Category.Trips
  if (pairs >= 2) return Category.TwoPair
  if (pairs === 1) return Category.Pair
  return Category.HighCard
}
