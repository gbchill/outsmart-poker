import { assertDistinct, remainingDeck, type Card } from './cards.ts'
import { equityExact } from './equity.ts'
import { Category, categoryOf, evaluate, partialCategory } from './evaluator.ts'

export interface DrawOuts {
  /** Unseen cards that complete the draw. */
  outs: Card[]
  /** Hero's category before the next card. */
  current: Category
  /** Cards hero hasn't seen: 47 on the flop, 46 on the turn, less any known dead cards. */
  unseen: number
}

/**
 * Outs to reach at least `target` on the next card.
 *
 * A card only counts if hero's hand reaches `target` *and* beats what the
 * board makes on its own. That keeps out cards that merely pair the board or
 * put a straight on the board for everyone.
 *
 * `dead` holds other cards hero knows about (a shown hand): they can't come,
 * so they are neither outs nor unseen.
 */
export function drawOuts(
  hole: readonly Card[],
  board: readonly Card[],
  target: Category,
  dead: readonly Card[] = [],
): DrawOuts {
  if (hole.length !== 2) throw new Error('Hero needs two hole cards')
  if (board.length !== 3 && board.length !== 4)
    throw new Error('Outs are counted on the flop or turn')
  assertDistinct([...hole, ...board, ...dead])

  const current = categoryOf(evaluate([...hole, ...board]))
  const unseenCards = remainingDeck([...hole, ...board, ...dead])
  const outs: Card[] = []
  if (current < target) {
    for (const card of unseenCards) {
      const nextBoard = [...board, card]
      const category = categoryOf(evaluate([...hole, ...nextBoard]))
      if (category >= target && category > partialCategory(nextBoard)) outs.push(card)
    }
  }
  return { outs, current, unseen: unseenCards.length }
}

export interface TrueOuts {
  /** Next cards that put hero ahead. */
  winning: Card[]
  /** Next cards that leave hero tied. */
  tying: Card[]
  /** Cards neither player can see. */
  unseen: number
}

/**
 * Outs against a known hand: which next cards leave hero ahead (or tied).
 * On the turn this is final; on the flop it means "ahead on the turn".
 */
export function trueOuts(
  hero: readonly Card[],
  villain: readonly Card[],
  board: readonly Card[],
): TrueOuts {
  if (board.length !== 3 && board.length !== 4)
    throw new Error('Outs are counted on the flop or turn')
  assertDistinct([...hero, ...villain, ...board])
  const winning: Card[] = []
  const tying: Card[] = []
  const unseenCards = remainingDeck([...hero, ...villain, ...board])
  for (const card of unseenCards) {
    const h = evaluate([...hero, ...board, card])
    const v = evaluate([...villain, ...board, card])
    if (h > v) winning.push(card)
    else if (h === v) tying.push(card)
  }
  return { winning, tying, unseen: unseenCards.length }
}

export interface AheadByRiver {
  /** Share of runouts hero wins outright. */
  win: number
  /** Share of runouts that end in a split pot. */
  tie: number
  /** Runouts counted: 990 on the flop, 44 on the turn. */
  runouts: number
}

/**
 * The exact chance hero beats a known hand once the board is complete,
 * counted over every runout.
 *
 * On the flop this is not "hit one of the turn outs in two cards": villain
 * can redraw on the river (a set fills up against a made flush) and hero can
 * get there with two running cards.
 */
export function aheadByRiver(
  hero: readonly Card[],
  villain: readonly Card[],
  board: readonly Card[],
): AheadByRiver {
  if (hero.length !== 2 || villain.length !== 2) throw new Error('Each hand needs two cards')
  if (board.length !== 3 && board.length !== 4)
    throw new Error('Outs are counted on the flop or turn')
  const result = equityExact(
    [
      [hero[0]!, hero[1]!],
      [villain[0]!, villain[1]!],
    ],
    board,
  )
  const { win, tie } = result.players[0]!
  return { win, tie, runouts: result.samples }
}
