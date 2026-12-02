import { potOddsRatio, requiredEquity } from '../../engine/odds.ts'
import type { Rng } from '../../engine/rng.ts'
import { money, pct, ratio } from '../text.ts'
import type { ChoiceExercise, Generator } from '../types.ts'
import { SIZES, potAndBet } from './potOdds.ts'

/** Minimum gap between any two options, so a fast answer is never a coin flip on rounding. */
export const MIN_GAP_PCT = 2.5
export const MIN_GAP_RATIO = 0.3

type Draft = Omit<ChoiceExercise, 'id' | 'skillId' | 'seed' | 'tier'>

/**
 * Pick the distractors: common mistakes first, then near misses, keeping
 * every option at least `gap` from the others.
 */
function spread(
  rng: Rng,
  correct: number,
  mistakes: number[],
  nearby: number[],
  gap: number,
  valid: (v: number) => boolean,
): number[] {
  const chosen = [correct]
  const fits = (v: number) => valid(v) && chosen.every((c) => Math.abs(c - v) >= gap)
  for (const v of [...rng.shuffle([...mistakes]), ...rng.shuffle([...nearby])]) {
    if (chosen.length === 4) break
    if (fits(v)) chosen.push(v)
  }
  for (let k = 2; chosen.length < 4; k++) {
    const v = correct + (k % 2 ? 1 : -1) * gap * Math.ceil(k / 2) * 1.5
    if (fits(v)) chosen.push(v)
  }
  return rng.shuffle(chosen)
}

function requiredQuestion(rng: Rng, tier: number): Draft {
  const { pot, bet } = potAndBet(rng, tier)
  const req = requiredEquity(pot, bet) * 100
  const values = spread(
    rng,
    req,
    [(bet / (pot + bet)) * 100, (bet / pot) * 100, (bet / (pot + 2 * bet)) * 100 + 10],
    [req - 6, req + 6, req - 10, req + 9],
    MIN_GAP_PCT,
    (v) => v > 1 && v < 90,
  )
  const options = values.map((v) => pct(v / 100))
  return {
    kind: 'choice',
    context: `Villain bets ${money(bet)} into ${money(pot)}.`,
    prompt: 'Equity needed to call?',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    options,
    answer: values.indexOf(req),
    hint: 'Call ÷ (pot + bet + call).',
    solution: [
      {
        text: 'Call over the pot after calling.',
        math: `${money(bet)} ÷ ${money(pot + 2 * bet)} = ${pct(req / 100)}`,
      },
    ],
    answerLabel: pct(req / 100),
  }
}

function ratioQuestion(rng: Rng, tier: number): Draft {
  const { pot, bet } = potAndBet(rng, tier)
  const x = potOddsRatio(pot, bet)
  const values = spread(
    rng,
    x,
    [pot / bet, (pot + 2 * bet) / bet, x + 1],
    [x - 1, x + 2, x - 0.5, x + 0.5],
    MIN_GAP_RATIO,
    (v) => v > 0.4,
  )
  const options = values.map(ratio)
  return {
    kind: 'choice',
    context: `Villain bets ${money(bet)} into ${money(pot)}.`,
    prompt: 'Your pot odds?',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    options,
    answer: values.indexOf(x),
    hint: '(Pot + bet) : call.',
    solution: [
      {
        text: 'What you can win against what you call.',
        math: `${money(pot + bet)} : ${money(bet)} = ${ratio(x)}`,
      },
    ],
    answerLabel: ratio(x),
  }
}

function shortcutQuestion(rng: Rng): Draft {
  const size = rng.pick(SIZES)
  const value = (f: number) => (f / (1 + 2 * f)) * 100
  const correct = value(size.f)
  // The other common sizes are the natural wrong answers; skip any too close to tell apart.
  const values = spread(
    rng,
    correct,
    SIZES.filter((s) => s !== size).map((s) => value(s.f)),
    [],
    MIN_GAP_PCT,
    (v) => v > 1 && v < 90,
  )
  return {
    kind: 'choice',
    context: `Villain bets ${size.label}.`,
    prompt: 'Equity needed to call?',
    options: values.map((v) => pct(v / 100)),
    answer: values.indexOf(correct),
    hint: 'Pretend the pot is $100.',
    solution: [{ text: `${size.short}: ${pct(correct / 100)}.` }],
    answerLabel: pct(correct / 100),
  }
}

function decisionQuestion(rng: Rng, tier: number): Draft {
  const { pot, bet } = potAndBet(rng, Math.max(tier, 1))
  const req = requiredEquity(pot, bet)
  const call = rng.bool(0.5)
  const margin = 0.05 + rng.next() * 0.12
  const eq = Math.min(
    0.9,
    Math.max(0.03, Math.round((call ? req + margin : req - margin) * 100) / 100),
  )
  const right = eq > req
  return {
    kind: 'choice',
    layout: 'decision',
    context: `Villain bets ${money(bet)} into ${money(pot)}. Your equity: ${pct(eq)}.`,
    prompt: 'Call or fold?',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    options: ['Fold', 'Call'],
    answer: right ? 1 : 0,
    hint: 'Compare your equity with the equity the price demands.',
    solution: [
      { text: `You need ${pct(req)}.`, math: `${pct(eq)} ${right ? '>' : '<'} ${pct(req)}` },
    ],
    answerLabel: right ? `Call (${pct(eq)} vs ${pct(req)})` : `Fold (${pct(eq)} vs ${pct(req)})`,
  }
}

/** One question of the 60-second pot-odds sprint. Tier rises with the score. */
export const sprintQuestion: Generator = (rng, tier) => {
  const pool =
    tier === 0
      ? ['required', 'shortcut', 'decision']
      : ['required', 'ratio', 'shortcut', 'decision']
  switch (rng.pick(pool)) {
    case 'required':
      return requiredQuestion(rng, tier)
    case 'ratio':
      return ratioQuestion(rng, tier)
    case 'shortcut':
      return shortcutQuestion(rng)
    default:
      return decisionQuestion(rng, tier)
  }
}

/** Tier for the next question: one step up every five correct answers. */
export const sprintTier = (correct: number) => Math.min(4, Math.floor(correct / 5))
