import { FULL_DECK } from '../../engine/cards.ts'
import {
  breakEvenFoldFrequency,
  evBluff,
  evCall,
  evSemiBluff,
  impliedOddsNeeded,
  semiBluffBreakEvenFold,
} from '../../engine/ev.ts'
import { Category, categoryOf, evaluate } from '../../engine/evaluator.ts'
import { hitProbability, requiredEquity } from '../../engine/odds.ts'
import type { Rng } from '../../engine/rng.ts'
import { retry } from '../dealer.ts'
import { DRAWS, buildDraw, type DrawType } from '../draws.ts'
import {
  aMoney,
  cash,
  money,
  pct,
  plural,
  ratio,
  signedCash,
  streetName,
  withArticle,
} from '../text.ts'
import type { Generator } from '../types.ts'
import { potAndBet } from './potOdds.ts'

const round2 = (x: number) => Math.round(x * 100) / 100

/** Round pot and bet sizes for the first tier, so the arithmetic stays mental. */
function friendlyPotAndBet(rng: Rng, tier: number): { pot: number; bet: number } {
  if (tier > 0) return potAndBet(rng, tier)
  const pot = rng.pick([100, 200])
  return { pot, bet: pot * rng.pick([0.5, 1]) }
}

const drawPool = (tier: number): DrawType[] =>
  tier <= 1 ? ['flush', 'oesd'] : ['flush', 'oesd', 'gutshot', 'double-gutshot', 'flush-oesd']

/** Unit 6 · The EV of a call: equity × final pot − the call. */
export const evCallGen: Generator = (rng, tier) => {
  const fromDraw = tier >= 2 && rng.bool(0.5)
  const { pot, bet } = friendlyPotAndBet(rng, tier)
  const finalPot = pot + 2 * bet

  if (fromDraw) {
    const spot = buildDraw(rng, rng.pick(drawPool(tier)), 'turn')
    const outs = spot.outs.length
    const eq = outs / 46
    const ev = evCall(pot, bet, eq)
    return {
      kind: 'numeric',
      context: `Turn. You have ${withArticle(DRAWS[spot.type].name)} and win only if you hit.`,
      prompt: `Villain bets ${money(bet)} into ${money(pot)}. What is the **EV of calling**, in dollars?`,
      table: { hero: spot.hero, board: spot.board, villain: 'hidden', pot, villainBet: bet },
      answer: round2(ev),
      tolerance: round2(Math.max(1.5, finalPot * 0.015)),
      unit: '$',
      hint: 'Your equity is outs ÷ unseen cards. Multiply it by the pot after your call, then subtract the call.',
      solution: [
        {
          text: `You hit ${outs} of the 46 unseen cards, so your equity is ${pct(eq)}.`,
          math: `${outs} ÷ 46 = ${pct(eq)}`,
        },
        {
          text: 'If you call, the pot holds the pot, the bet and your call.',
          math: `${money(pot)} + ${money(bet)} + ${money(bet)} = ${money(finalPot)}`,
        },
        {
          text: 'On average you win your share of it, minus what the call costs.',
          math: `${outs}/46 × ${money(finalPot)} − ${money(bet)} = ${signedCash(ev)}`,
        },
        {
          text:
            ev >= 0
              ? 'Positive: the call makes money in the long run.'
              : 'Negative: folding (EV $0) loses less than calling.',
        },
      ],
      answerLabel: signedCash(ev),
      highlight: spot.outs,
    }
  }

  const eq =
    tier === 0
      ? rng.pick([0.2, 0.25, 0.3, 0.4, 0.5])
      : tier === 1
        ? rng.int(3, 11) * 0.05
        : rng.int(12, 58) / 100
  const ev = evCall(pot, bet, eq)
  return {
    kind: 'numeric',
    context: `The pot is ${money(pot)}. Villain bets ${money(bet)}. Your equity is ${pct(eq)}.`,
    prompt: 'What is the **EV of calling**, in dollars?',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    answer: round2(ev),
    tolerance: tier <= 1 ? 1 : round2(Math.max(1, finalPot * 0.01)),
    unit: '$',
    hint: 'Multiply your equity by the pot after your call, then subtract the call.',
    solution: [
      {
        text: 'If you call, the pot holds the pot, the bet and your call.',
        math: `${money(pot)} + ${money(bet)} + ${money(bet)} = ${money(finalPot)}`,
      },
      {
        text: 'On average you win your equity’s share of it.',
        math: `${pct(eq)} × ${money(finalPot)} = ${cash(eq * finalPot)}`,
      },
      {
        text: `Subtract the ${money(bet)} the call costs.`,
        math: `${cash(eq * finalPot)} − ${money(bet)} = ${signedCash(ev)}`,
      },
      {
        text:
          ev >= 0
            ? 'Positive: the call makes money in the long run.'
            : 'Negative: folding (EV $0) loses less than calling.',
      },
    ],
    answerLabel: signedCash(ev),
  }
}

/** A river where hero's draw missed: hero can only win by betting. */
function missedRiver(rng: Rng, tier: number) {
  return retry(rng, (r) => {
    const type = r.pick(drawPool(tier))
    const spot = buildDraw(r, type, 'turn')
    const used = new Set([...spot.hero, ...spot.board, ...spot.outs])
    const river = r.pick(FULL_DECK.filter((c) => !used.has(c)))
    const board = [...spot.board, river]
    if (categoryOf(evaluate([...spot.hero, ...board])) !== Category.HighCard) return null
    return { type, hero: spot.hero, board }
  })
}

/** Unit 6 · Bluff EV: f·P − (1 − f)·B, and the fold rate that breaks even. */
export const bluffEvGen: Generator = (rng, tier) => {
  const spot = missedRiver(rng, tier)
  const { pot, bet } = friendlyPotAndBet(rng, tier)
  const table = {
    hero: spot.hero,
    board: spot.board,
    villain: 'hidden' as const,
    pot,
    heroBet: bet,
  }
  const context = `River. Your ${DRAWS[spot.type].name} missed. Assume you can’t win at showdown.`
  const mode = tier === 0 ? 'ev' : rng.pick(['ev', 'break-even'] as const)

  if (mode === 'break-even') {
    const alpha = breakEvenFoldFrequency(pot, bet)
    return {
      kind: 'numeric',
      context,
      prompt: `You bluff ${money(bet)} into ${money(pot)}. How often must villain **fold** for the bluff to break even?`,
      table,
      answer: Number((alpha * 100).toFixed(1)),
      tolerance: tier <= 1 ? 1 : 0.6,
      unit: '%',
      hint: 'You risk your bet to win the pot. Divide the risk by the risk plus the reward.',
      solution: [
        { text: `You risk ${money(bet)} to win the ${money(pot)} pot.` },
        {
          text: 'The bluff breaks even when folds win back what the calls cost.',
          math: `${money(bet)} ÷ (${money(pot)} + ${money(bet)}) = ${pct(alpha)}`,
        },
        { text: `If villain folds more than ${pct(alpha)} of the time, the bluff makes money.` },
      ],
      answerLabel: pct(alpha),
    }
  }

  const f =
    tier === 0
      ? rng.pick([0.3, 0.4, 0.5, 0.6])
      : tier === 1
        ? rng.int(4, 14) * 0.05
        : rng.int(20, 75) / 100
  const ev = evBluff(pot, bet, f)
  return {
    kind: 'numeric',
    context,
    prompt: `You bluff ${money(bet)} into ${money(pot)}. Villain folds **${pct(f)}** of the time. What is the bluff’s **EV**?`,
    table,
    answer: round2(ev),
    tolerance: tier <= 1 ? 1 : round2(Math.max(1, (pot + bet) * 0.01)),
    unit: '$',
    hint: 'Add what you win when villain folds, then subtract what you lose when villain calls.',
    solution: [
      {
        text: `When villain folds (${pct(f)}), you win the ${money(pot)} pot.`,
        math: `${pct(f)} × ${money(pot)} = ${cash(f * pot)}`,
      },
      {
        text: `When villain calls (${pct(1 - f)}), you lose your ${money(bet)} bet.`,
        math: `${pct(1 - f)} × ${money(bet)} = ${cash((1 - f) * bet)}`,
      },
      {
        text: 'The difference is what the bluff earns on average.',
        math: `${cash(f * pot)} − ${cash((1 - f) * bet)} = ${signedCash(ev)}`,
      },
    ],
    answerLabel: signedCash(ev),
  }
}

/** Unit 6 · Implied odds: how much more a draw must win later to justify the call. */
export const impliedOddsGen: Generator = (rng, tier) => {
  const spot = retry(rng, (r) => {
    const draw = buildDraw(r, r.pick(drawPool(tier)), 'turn')
    const { pot, bet } = potAndBet(r, Math.max(tier, 1))
    const eq = draw.outs.length / 46
    // Only spots where the direct price is clearly too high.
    if (requiredEquity(pot, bet) - eq < 0.03) return null
    return { draw, pot, bet, eq, needed: impliedOddsNeeded(pot, bet, eq) }
  })
  const { draw, pot, bet, needed } = spot
  const outs = draw.outs.length
  const misses = 46 - outs
  const totalNeeded = (bet * misses) / outs
  const context = `Turn. You have ${withArticle(DRAWS[draw.type].name)} and win only if you hit.`
  const steps = [
    {
      text: `You hit with ${plural(outs, 'card')} and miss with the other ${misses}.`,
      math: `Odds against: ${misses} : ${outs} ≈ ${ratio(misses / outs)}`,
    },
    {
      text: `To break even, a hit must pay ${ratio(misses / outs).replace(' : 1', '')} times your call.`,
      math: `${money(bet)} × ${misses} ÷ ${outs} = ${cash(totalNeeded)}`,
    },
    {
      text: `The pot and the bet already pay ${money(pot + bet)} of that.`,
      math: `${cash(totalNeeded)} − ${money(pot + bet)} = ${cash(needed)} more`,
    },
  ]
  const table = {
    hero: draw.hero,
    board: draw.board,
    villain: 'hidden' as const,
    pot,
    villainBet: bet,
  }

  if (tier >= 2 && rng.bool(0.5)) {
    const behind = retry(rng, (r) => {
      const enough = r.bool(0.5)
      const raw = needed * (enough ? 1.5 + r.next() : 0.35 + r.next() * 0.35)
      const value = Math.max(5, Math.round(raw / 5) * 5)
      if (enough ? value < needed * 1.35 : value > needed * 0.75) return null
      return value
    })
    const call = behind >= needed
    return {
      kind: 'choice',
      layout: 'decision',
      context,
      prompt: `Villain bets ${money(bet)} into ${money(pot)} and has **${money(behind)}** left. If you hit, you win all of it. **Call or fold?**`,
      table,
      options: ['Fold', 'Call'],
      answer: call ? 1 : 0,
      hint: 'Work out how much more you need to win when you hit, then compare it with villain’s stack.',
      solution: [
        ...steps,
        {
          text: call
            ? `Villain has ${money(behind)} left, more than the ${cash(needed)} you need: call.`
            : `Villain has only ${money(behind)} left, less than the ${cash(needed)} you need: fold.`,
        },
      ],
      answerLabel: call
        ? `Call (need ${cash(needed)}, ${money(behind)} behind)`
        : `Fold (need ${cash(needed)}, ${money(behind)} behind)`,
      highlight: draw.outs,
    }
  }

  return {
    kind: 'numeric',
    context,
    prompt: `Villain bets ${money(bet)} into ${money(pot)}. How much **more** must you win on the river, when you hit, for the call to break even?`,
    table,
    answer: round2(needed),
    tolerance: round2(Math.max(3, needed * 0.06)),
    unit: '$',
    hint: 'Turn your outs into odds against, multiply by the call, then subtract what the pot already pays.',
    solution: steps,
    answerLabel: `${cash(needed)} more`,
    highlight: draw.outs,
  }
}

/** Unit 6 · Semi-bluff: fold equity plus the draw's equity when called. */
export const semiBluffGen: Generator = (rng, tier) => {
  const breakEven = tier >= 3 && rng.bool(0.5)
  // Not every semi-bluff makes money: about a third of the EV questions lose,
  // when villain folds too rarely for the draw to make up the difference.
  const wantProfit = rng.bool(0.65)
  const spot = retry(rng, (r) => {
    const street = breakEven || r.bool(0.5) ? 'turn' : 'flop'
    const draw = buildDraw(r, r.pick(drawPool(tier)), street)
    const cards: 1 | 2 = street === 'flop' ? 2 : 1
    const eq = hitProbability(draw.outs.length, street === 'flop' ? 47 : 46, cards)
    const { pot, bet } = potAndBet(r, Math.max(tier, 1))
    if (breakEven) {
      const fold = semiBluffBreakEvenFold(pot, bet, eq)
      if (fold < 0.05 || fold > 0.6) return null
      return { draw, street, cards, eq, pot, bet, fold }
    }
    const fold = tier <= 1 ? r.pick([0.15, 0.2, 0.3, 0.4, 0.5, 0.6]) : r.int(10, 65) / 100
    const ev = evSemiBluff(pot, bet, fold, eq)
    if (ev > 0 !== wantProfit || Math.abs(ev) < 1) return null
    return { draw, street, cards, eq, pot, bet, fold }
  })
  const { draw, cards, eq, pot, bet } = spot
  const finalPot = pot + 2 * bet
  const whenCalled = eq * finalPot - bet
  const table = {
    hero: draw.hero,
    board: draw.board,
    villain: 'hidden' as const,
    pot,
    heroBet: bet,
  }
  const context = `${streetName(draw.board.length)}. You have ${withArticle(DRAWS[draw.type].name)} (${plural(draw.outs.length, 'out')}).`
  const calledStep = {
    text: `If called, you play for ${aMoney(finalPot)} pot with ${pct(eq)} equity (${cards === 2 ? 'two cards' : 'one card'} to come).`,
    math: `${cards === 1 ? `${draw.outs.length}/46` : pct(eq)} × ${money(finalPot)} − ${money(bet)} = ${signedCash(whenCalled)}`,
  }

  if (breakEven) {
    const f = spot.fold
    const alpha = breakEvenFoldFrequency(pot, bet)
    return {
      kind: 'numeric',
      context,
      prompt: `You move **all-in** for ${money(bet)} into ${money(pot)}. How often must villain **fold** for this to break even?`,
      table,
      answer: Number((f * 100).toFixed(1)),
      tolerance: 1.5,
      unit: '%',
      hint: 'Work out what the shove loses when called. Folds must win that back.',
      solution: [
        calledStep,
        {
          text: `Folds must win back that loss: f × ${money(pot)} = (1 − f) × ${cash(-whenCalled)}.`,
          math: `f = ${cash(-whenCalled)} ÷ (${money(pot)} + ${cash(-whenCalled)}) = ${pct(f)}`,
        },
        {
          text: `A pure bluff would need ${pct(alpha)} folds. Your draw lowers that because it sometimes wins when called.`,
        },
      ],
      answerLabel: pct(f),
      highlight: draw.outs,
    }
  }

  const f = spot.fold
  const ev = evSemiBluff(pot, bet, f, eq)
  return {
    kind: 'numeric',
    context,
    prompt: `You move **all-in** for ${money(bet)} into ${money(pot)}. Villain folds **${pct(f)}** of the time. What is your **EV**?`,
    table,
    answer: round2(ev),
    tolerance: round2(Math.max(1.5, finalPot * 0.015)),
    unit: '$',
    hint: 'Weight two outcomes: villain folds (you win the pot) and villain calls (you gamble with your equity).',
    solution: [
      {
        text: `If villain folds (${pct(f)}), you win the ${money(pot)} pot.`,
        math: `${pct(f)} × ${money(pot)} = ${cash(f * pot)}`,
      },
      calledStep,
      {
        text: `Weight the called case by how often it happens (${pct(1 - f)}) and add.`,
        math: `${cash(f * pot)} + ${pct(1 - f)} × ${signedCash(whenCalled)} = ${signedCash(ev)}`,
      },
      {
        text:
          ev >= 0
            ? 'Positive: the semi-bluff makes money on average.'
            : 'Negative: villain doesn’t fold often enough for your draw to make up the difference.',
      },
    ],
    answerLabel: signedCash(ev),
    highlight: draw.outs,
  }
}
