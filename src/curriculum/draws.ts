import { rankOf, suitOf, type Card, type Rank } from '../engine/cards.ts'
import { Category, categoryOf, evaluate } from '../engine/evaluator.ts'
import { drawOuts } from '../engine/outs.ts'
import type { Rng } from '../engine/rng.ts'
import { Dealer, hasPair, maxSuitCount, retry } from './dealer.ts'

export type DrawType =
  | 'flush'
  | 'oesd'
  | 'gutshot'
  | 'double-gutshot'
  | 'overcards'
  | 'flush-oesd'
  | 'flush-gutshot'
  | 'flush-overcards'
  | 'oesd-overcards'
  | 'gutshot-overcards'

export const DRAWS: Record<
  DrawType,
  { name: string; outs: number; target: Category; goal: string }
> = {
  flush: { name: 'flush draw', outs: 9, target: Category.Flush, goal: 'make a flush' },
  oesd: {
    name: 'open-ended straight draw',
    outs: 8,
    target: Category.Straight,
    goal: 'make a straight',
  },
  gutshot: {
    name: 'gutshot straight draw',
    outs: 4,
    target: Category.Straight,
    goal: 'make a straight',
  },
  'double-gutshot': {
    name: 'double gutshot',
    outs: 8,
    target: Category.Straight,
    goal: 'make a straight',
  },
  overcards: {
    name: 'two overcards',
    outs: 6,
    target: Category.Pair,
    goal: 'pair one of your cards',
  },
  'flush-oesd': {
    name: 'flush draw and an open-ender',
    outs: 15,
    target: Category.Straight,
    goal: 'make a straight or a flush',
  },
  'flush-gutshot': {
    name: 'flush draw and a gutshot',
    outs: 12,
    target: Category.Straight,
    goal: 'make a straight or a flush',
  },
  'flush-overcards': {
    name: 'flush draw and two overcards',
    outs: 15,
    target: Category.Pair,
    goal: 'make a flush or pair one of your cards',
  },
  'oesd-overcards': {
    name: 'open-ender and two overcards',
    outs: 14,
    target: Category.Pair,
    goal: 'make a straight or pair one of your cards',
  },
  'gutshot-overcards': {
    name: 'gutshot and two overcards',
    outs: 10,
    target: Category.Pair,
    goal: 'make a straight or pair one of your cards',
  },
}

export interface DrawSpot {
  type: DrawType
  hero: Card[]
  board: Card[]
  outs: Card[]
  /** For straight draws: the ranks that complete the straight. */
  straightRanks: Rank[]
  /** For flush draws: hero's suit. */
  flushSuit: number | null
  /** For overcards: hero's two ranks, both above the board. */
  overRanks: Rank[]
}

export interface DrawOptions {
  /**
   * A flush draw with one suited card in hand (the ace) and three on the
   * board, instead of two and two.
   */
  oneCardFlush?: boolean
}

export type Street = 'flop' | 'turn'

const shuffleRanks = (rng: Rng, ranks: Rank[]) => rng.shuffle(ranks.slice())

/**
 * Deal a clean draw of the given type. The template places the cards; the
 * engine then counts the outs, and the spot is kept only if it matches the
 * textbook count (no accidental extra draws, pairs or made hands).
 */
export function buildDraw(
  rng: Rng,
  type: DrawType,
  street: Street,
  options: DrawOptions = {},
): DrawSpot {
  const boardSize = street === 'flop' ? 3 : 4
  return retry(rng, (r) => {
    const d = new Dealer(r)
    let hero: Card[] = []
    let board: Card[] = []
    let flushSuit: number | null = null
    const offSuit = (s: number) => (c: Card) => suitOf(c) !== s

    if (type === 'flush' && options.oneCardFlush) {
      const s = r.int(0, 3)
      flushSuit = s
      hero = [d.exact(12, s), d.random(offSuit(s))]
      board = [d.ofSuit(s), d.ofSuit(s), d.ofSuit(s)]
      while (board.length < boardSize) board.push(d.random(offSuit(s)))
    } else if (type === 'flush') {
      const s = r.int(0, 3)
      flushSuit = s
      hero = [d.ofSuit(s), d.ofSuit(s)]
      board = [d.ofSuit(s), d.ofSuit(s)]
      while (board.length < boardSize) board.push(d.random(offSuit(s)))
    } else if (type === 'flush-overcards') {
      // Two big suited cards over a low two-tone board.
      const s = r.int(0, 3)
      flushSuit = s
      const high = r.int(10, 12)
      const second = r.int(9, high - 1)
      hero = [d.exact(high, s), d.exact(second, s)]
      const under = (c: Card) => rankOf(c) < second
      board = [d.ofSuit(s, under), d.ofSuit(s, under), d.random((c) => under(c) && suitOf(c) !== s)]
      while (board.length < boardSize) board.push(d.random((c) => under(c) && suitOf(c) !== s))
    } else if (type === 'oesd-overcards' || type === 'gutshot-overcards') {
      // Open-ender: K-Q on J-10, both ends open. Gutshot: K-Q on J-9, a ten fills it.
      const oesd = type === 'oesd-overcards'
      const top = oesd ? r.int(9, 11) : r.int(9, 12)
      hero = [d.ofRank(top), d.ofRank(top - 1)]
      board = [d.ofRank(top - 2), d.ofRank(oesd ? top - 3 : top - 4)]
      while (board.length < boardSize) board.push(d.random((c) => rankOf(c) <= top - 6))
    } else if (type === 'oesd' || type === 'gutshot' || type === 'double-gutshot') {
      let ranks: Rank[]
      if (type === 'oesd') {
        const low = r.int(1, 8)
        ranks = [low, low + 1, low + 2, low + 3]
      } else if (type === 'gutshot') {
        const low = r.int(0, 8)
        ranks = [low, low + 1, low + 3, low + 4]
      } else {
        const low = r.int(0, 6)
        ranks = [low, low + 2, low + 3, low + 4, low + 6]
      }
      const order = shuffleRanks(r, ranks)
      hero = [d.ofRank(order[0]!), d.ofRank(order[1]!)]
      board = order.slice(2).map((rank) => d.ofRank(rank))
      const lo = Math.min(...ranks) - 2
      const hi = Math.max(...ranks) + 2
      while (board.length < boardSize) board.push(d.random((c) => rankOf(c) < lo || rankOf(c) > hi))
      if (board.length > boardSize) return null
    } else if (type === 'overcards') {
      const high = r.int(9, 12)
      const second = r.int(8, high - 1)
      hero = [d.ofRank(high), d.ofRank(second)]
      const below = second - 1
      while (board.length < boardSize) board.push(d.random((c) => rankOf(c) <= below - 1))
    } else {
      // Combo draws: suited connectors with two of their suit on board.
      const s = r.int(0, 3)
      flushSuit = s
      const top = r.int(5, 11)
      hero = [d.exact(top, s), d.exact(top - 1, s)]
      if (type === 'flush-oesd') {
        board = [d.exact(top - 2, s), d.ofSuit(s, (c) => Math.abs(rankOf(c) - top) > 5)]
        board.push(d.ofRank(top - 3, offSuit(s)))
      } else {
        board = [d.exact(top - 3, s), d.ofSuit(s, (c) => Math.abs(rankOf(c) - top) > 5)]
        board.push(d.ofRank(top - 4, offSuit(s)))
      }
      while (board.length < boardSize) {
        board.push(d.random((c) => suitOf(c) !== s && Math.abs(rankOf(c) - top) > 5))
      }
    }

    board = r.shuffle(board)
    const all = [...hero, ...board]
    if (hasPair(all)) return null
    if (flushSuit === null && maxSuitCount(all) > 2) return null
    if (categoryOf(evaluate(all)) !== Category.HighCard) return null

    const info = DRAWS[type]
    const result = drawOuts(hero, board, info.target)
    if (result.outs.length !== info.outs) return null
    // A pure flush draw must not hide a straight draw, and vice versa.
    if (type === 'flush' && drawOuts(hero, board, Category.Straight).outs.length !== 9) return null

    // Straight outs are the ones not of the flush suit (flush-suit cards make a flush anyway).
    const makes = (card: Card) => categoryOf(evaluate([...hero, ...board, card]))
    const straightRanks = [
      ...new Set(
        result.outs
          .filter((c) => suitOf(c) !== flushSuit && makes(c) === Category.Straight)
          .map(rankOf),
      ),
    ].sort((a, b) => b - a)
    const overRanks = type.includes('overcards') ? hero.map(rankOf).sort((a, b) => b - a) : []

    return { type, hero, board, outs: result.outs, straightRanks, flushSuit, overRanks }
  })
}
