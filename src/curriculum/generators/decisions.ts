import { describeHand, evaluate } from '../../engine/evaluator.ts'
import { equityExact, type Hand } from '../../engine/equity.ts'
import { hitProbability, requiredEquity } from '../../engine/odds.ts'
import { Dealer, retry } from '../dealer.ts'
import { DRAWS, buildDraw, type DrawType } from '../draws.ts'
import { aMoney, money, pct, plural, streetName, withArticle } from '../text.ts'
import type { Generator } from '../types.ts'
import { potAndBet } from './potOdds.ts'

const MARGIN = 0.03

/** Unit 5 · Call or fold with a draw: equity from outs vs the price. */
export const callFoldDraw: Generator = (rng, tier) => {
  const pool: DrawType[] =
    tier <= 1 ? ['flush', 'oesd'] : ['flush', 'oesd', 'gutshot', 'flush-oesd', 'double-gutshot']
  const result = retry(rng, (r) => {
    const type = r.pick(pool)
    const street = r.bool(0.5) ? 'flop' : 'turn'
    const spot = buildDraw(r, type, street)
    const allIn = street === 'flop' && r.bool(0.5)
    const cards: 1 | 2 = allIn ? 2 : 1
    const { pot, bet } = potAndBet(r, Math.max(tier, 1))
    const unseen = street === 'flop' ? 47 : 46
    const eq = hitProbability(spot.outs.length, unseen, cards)
    const req = requiredEquity(pot, bet)
    if (Math.abs(eq - req) < MARGIN) return null
    return { spot, type, allIn, cards, pot, bet, unseen, eq, req }
  })
  const { spot, type, allIn, cards, pot, bet, unseen, eq, req } = result
  const call = eq > req
  const outs = spot.outs.length
  return {
    kind: 'choice',
    layout: 'decision',
    context: `${streetName(spot.board.length)}. You have ${withArticle(DRAWS[type].name)}. Assume you win only if you hit.`,
    prompt: `Villain ${allIn ? 'moves **all-in**' : 'bets'} ${money(bet)} into ${money(pot)}. **Call or fold?**`,
    table: {
      hero: spot.hero,
      board: spot.board,
      villain: 'hidden',
      pot,
      villainBet: bet,
      villainLabel: allIn ? 'Villain · all-in' : 'Villain',
    },
    options: ['Fold', 'Call'],
    answer: call ? 1 : 0,
    hint: 'Compare your chance to hit with the equity the price demands.',
    solution: [
      {
        text: `You have ${plural(outs, 'out')} and ${cards === 2 ? 'see two cards (villain is all-in)' : 'see one card'}.`,
        math: `Chance to hit ≈ ${pct(eq)}${cards === 2 ? '' : ` (${outs} ÷ ${unseen})`}`,
      },
      {
        text: `To call you need ${money(bet)} out of ${aMoney(pot + 2 * bet)} final pot.`,
        math: `${money(bet)} ÷ ${money(pot + 2 * bet)} = ${pct(req)}`,
      },
      {
        text: call
          ? `${pct(eq)} is more than ${pct(req)}, so calling makes money in the long run.`
          : `${pct(eq)} is less than ${pct(req)}, so the price is too high: fold.`,
      },
    ],
    answerLabel: call
      ? `Call (${pct(eq)} vs ${pct(req)} needed)`
      : `Fold (${pct(eq)} vs ${pct(req)} needed)`,
    highlight: spot.outs,
  }
}

/** Unit 5 · Call or fold against a shown hand, with exact equity. */
export const callFoldEquity: Generator = (rng, tier) => {
  const result = retry(rng, (r) => {
    const d = new Dealer(r)
    const hero = [d.random(), d.random()] as unknown as Hand
    const villain = [d.random(), d.random()] as unknown as Hand
    const boardSize = r.bool(0.5) ? 3 : 4
    const board = Array.from({ length: boardSize }, () => d.random())
    const eq = equityExact([hero, villain], board).players[0]!.equity
    if (eq < 0.08 || eq > 0.62) return null
    const { pot, bet } = potAndBet(r, Math.max(tier, 2))
    const req = requiredEquity(pot, bet)
    if (Math.abs(eq - req) < MARGIN) return null
    return { hero: [...hero], villain: [...villain], board, eq, pot, bet, req }
  })
  const { hero, villain, board, eq, pot, bet, req } = result
  const call = eq > req
  const allIn = board.length === 3
  const runouts =
    board.length === 3 ? '990 possible turn-and-river runouts' : '44 possible river cards'
  return {
    kind: 'choice',
    layout: 'decision',
    context: `${streetName(board.length)}. Villain shows ${describeHand(evaluate([...villain, ...board])).toLowerCase()}.`,
    prompt: `Villain ${allIn ? 'moves **all-in**' : 'bets'} ${money(bet)} into ${money(pot)}. **Call or fold?**`,
    table: {
      hero,
      villain,
      board,
      pot,
      villainBet: bet,
      villainLabel: allIn ? 'Villain · all-in' : 'Villain',
    },
    options: ['Fold', 'Call'],
    answer: call ? 1 : 0,
    hint: 'Estimate your equity against this exact hand, then compare it with the price.',
    solution: [
      { text: `Against this hand your equity is ${pct(eq)}, counted over all ${runouts}.` },
      {
        text: `The price: ${money(bet)} into a final pot of ${money(pot + 2 * bet)}.`,
        math: `${money(bet)} ÷ ${money(pot + 2 * bet)} = ${pct(req)}`,
      },
      { text: call ? `${pct(eq)} > ${pct(req)}: call.` : `${pct(eq)} < ${pct(req)}: fold.` },
    ],
    answerLabel: call
      ? `Call (${pct(eq)} vs ${pct(req)} needed)`
      : `Fold (${pct(eq)} vs ${pct(req)} needed)`,
  }
}
