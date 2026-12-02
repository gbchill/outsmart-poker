import { rankOf, remainingDeck, suitOf } from '../../engine/cards.ts'
import { Category, categoryOf, describeHand, evaluate } from '../../engine/evaluator.ts'
import { drawOuts, trueOuts } from '../../engine/outs.ts'
import { Dealer, hasPair, retry } from '../dealer.ts'
import { DRAWS, buildDraw, type DrawSpot, type DrawType } from '../draws.ts'
import {
  cardsText,
  numberWord,
  plural,
  rankList,
  streetName,
  suitName,
  withArticle,
} from '../text.ts'
import type { ExerciseDraft, Generator, SolutionStep } from '../types.ts'

/** Worked solution for a single draw, with the real cards. */
function drawSolution(spot: DrawSpot): SolutionStep[] {
  const { type, hero, board, outs } = spot
  const seen = [...hero, ...board]
  if (type === 'flush') {
    const s = spot.flushSuit!
    const visible = seen.filter((c) => suitOf(c) === s).length
    return [
      {
        text: `A suit has 13 cards. You can see ${numberWord(visible)} ${suitName(s)}: two in your hand and ${numberWord(visible - 2)} on the board.`,
      },
      {
        text: 'Every other one completes your flush.',
        math: `13 − ${visible} = ${outs.length} outs`,
      },
    ]
  }
  if (type === 'overcards') {
    const [a, b] = hero.map(rankOf)
    return [
      {
        text: `Hitting ${rankList([a!])} or ${rankList([b!])} gives you a pair bigger than anything on the board.`,
      },
      {
        text: 'You hold one of each, so three of each are left.',
        math: `3 + 3 = ${outs.length} outs`,
      },
    ]
  }
  if (type === 'oesd' || type === 'gutshot' || type === 'double-gutshot') {
    const n = spot.straightRanks.length
    return [
      { text: `${capital(rankList(spot.straightRanks))} completes the straight.` },
      {
        text: `There are four cards of each rank, and you can't see any of them.`,
        math: `${n} × 4 = ${outs.length} outs`,
      },
    ]
  }
  // Combo draws: flush cards + straight cards − the ones counted twice
  const s = spot.flushSuit!
  const flushOuts = outs.filter((c) => suitOf(c) === s)
  const straightCards = remainingDeck(seen).filter((c) => spot.straightRanks.includes(rankOf(c)))
  const both = straightCards.filter((c) => suitOf(c) === s)
  return [
    {
      text: `Flush: 13 ${suitName(s)} minus the 4 you can see.`,
      math: `${flushOuts.length} cards`,
    },
    {
      text: `Straight: ${rankList(spot.straightRanks)}, four of each.`,
      math: `${straightCards.length} cards`,
    },
    {
      text: `${capital(cardsText(both))} ${both.length === 1 ? 'is' : 'are'} in both lists, so count ${both.length === 1 ? 'it' : 'them'} once.`,
      math: `${flushOuts.length} + ${straightCards.length} − ${both.length} = ${outs.length} outs`,
    },
  ]
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const DRAW_HINTS: Record<DrawType, string> = {
  flush: 'Count the cards of your suit you can see, then subtract from 13.',
  oesd: 'Which two ranks finish the straight? Each rank has four cards.',
  gutshot: 'Only one rank fills the gap. How many of it are left?',
  'double-gutshot': 'Two different ranks each fill a gap.',
  overcards: 'Pairing either of your cards works. You hold one of each rank.',
  'flush-oesd': 'Add the flush cards and the straight cards, but count shared cards once.',
  'flush-gutshot': 'Add the flush cards and the straight cards, but count shared cards once.',
}

function drawExercise(spot: DrawSpot, tier: number, asPick: boolean): ExerciseDraft {
  const info = DRAWS[spot.type]
  const street = streetName(spot.board.length)
  const named = tier <= 2
  const context = named ? `${street}. You have ${withArticle(info.name)}.` : `${street}.`
  const table = { hero: spot.hero, board: spot.board }
  const base = {
    context,
    table,
    hint: DRAW_HINTS[spot.type],
    solution: drawSolution(spot),
    answerLabel: plural(spot.outs.length, 'out'),
    highlight: spot.outs,
  }
  if (asPick) {
    return {
      ...base,
      kind: 'pick-cards',
      prompt: `Tap every card that would let you **${info.goal}** on the ${spot.board.length === 3 ? 'turn' : 'river'}.`,
      answer: spot.outs,
      dead: [...spot.hero, ...spot.board],
    }
  }
  return {
    ...base,
    kind: 'numeric',
    prompt: `How many outs do you have to **${info.goal}**?`,
    answer: spot.outs.length,
    tolerance: 0,
    unit: 'outs',
  }
}

/** Unit 2 · Counting outs for one draw. */
export const countOuts: Generator = (rng, tier) => {
  const pool: DrawType[][] = [
    ['flush'],
    ['flush', 'oesd'],
    ['flush', 'oesd', 'gutshot'],
    ['flush', 'oesd', 'gutshot', 'overcards'],
    ['flush', 'oesd', 'gutshot', 'overcards', 'double-gutshot'],
  ]
  const type = rng.pick(pool[Math.min(tier, 4)]!)
  const street = tier >= 2 && rng.bool(0.4) ? 'turn' : 'flop'
  const spot = buildDraw(rng, type, street)
  return drawExercise(spot, tier, rng.bool(tier <= 1 ? 0.6 : 0.35))
}

/** Unit 2 · Combo draws: add the draws, subtract the overlap. */
export const comboDraws: Generator = (rng, tier) => {
  const type: DrawType =
    tier === 0 ? 'flush-oesd' : rng.pick(['flush-oesd', 'flush-gutshot'] as const)
  const street = tier >= 3 && rng.bool(0.4) ? 'turn' : 'flop'
  const spot = buildDraw(rng, type, street)
  return drawExercise(spot, Math.min(tier, 2), tier >= 1 && rng.bool(0.3))
}

/**
 * Unit 2 · Dirty outs: against a set, flush cards that pair the board give
 * villain a full house (or quads), so they don't really win.
 */
export const dirtyOuts: Generator = (rng, tier) => {
  const street = tier >= 2 && rng.bool(0.5) ? 'turn' : 'flop'
  const boardSize = street === 'flop' ? 3 : 4
  const spot = retry(rng, (r) => {
    const d = new Dealer(r)
    const s = r.int(0, 3)
    const hero = [d.ofSuit(s), d.ofSuit(s)]
    const setRank = r.int(0, 12)
    const villain = [
      d.ofRank(setRank, (c) => suitOf(c) !== s),
      d.ofRank(setRank, (c) => suitOf(c) !== s),
    ]
    const board = [d.ofRank(setRank, (c) => suitOf(c) !== s), d.ofSuit(s), d.ofSuit(s)]
    while (board.length < boardSize) board.push(d.random((c) => suitOf(c) !== s))
    if (hasPair([...hero, ...board])) return null
    if (categoryOf(evaluate([...villain, ...board])) !== Category.Trips) return null

    const flush = drawOuts(hero, board, Category.Flush).outs
    if (flush.length !== 9) return null
    const result = trueOuts(hero, villain, board)
    if (result.tying.length > 0) return null
    const winning = result.winning
    if (winning.some((c) => !flush.includes(c))) return null // only flush cards should win
    const dirty = flush.filter((c) => !winning.includes(c))
    if (dirty.length === 0 || winning.length < 5) return null
    return { hero, villain, board: r.shuffle(board), flush, winning, dirty, suit: s }
  })

  const villainHand = describeHand(evaluate([...spot.villain, ...spot.board]))
  const solution: SolutionStep[] = [
    { text: `You have ${spot.flush.length} flush outs: the ${suitName(spot.suit)} you can't see.` },
    {
      text: `But ${cardsText(spot.dirty)} also ${spot.dirty.length === 1 ? 'pairs' : 'pair'} the board, which turns villain's set into a full house or better. ${spot.dirty.length === 1 ? 'That card loses' : 'Those cards lose'}.`,
      math: `${spot.flush.length} − ${spot.dirty.length} = ${spot.winning.length} outs that win`,
    },
  ]
  const asPick = rng.bool(0.4)
  const base = {
    context: `${streetName(spot.board.length)}. Villain shows ${villainHand.toLowerCase()}.`,
    table: { hero: spot.hero, board: spot.board, villain: spot.villain },
    hint: 'A full house beats a flush. Which flush cards would also pair the board?',
    solution,
    answerLabel: `${plural(spot.winning.length, 'out')} (not ${spot.flush.length})`,
    highlight: spot.winning,
  }
  if (asPick) {
    return {
      ...base,
      kind: 'pick-cards',
      prompt: `Tap every card that puts you **ahead** after the ${spot.board.length === 3 ? 'turn' : 'river'}.`,
      answer: spot.winning,
      dead: [...spot.hero, ...spot.villain, ...spot.board],
    }
  }
  return {
    ...base,
    kind: 'numeric',
    prompt:
      spot.board.length === 3
        ? 'How many of your flush outs put you **ahead on the turn**?'
        : 'How many of your outs **actually win**?',
    answer: spot.winning.length,
    tolerance: 0,
    unit: 'outs',
  }
}
