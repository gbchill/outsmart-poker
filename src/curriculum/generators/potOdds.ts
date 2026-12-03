import { potOddsRatio, requiredEquity } from '../../engine/odds.ts'
import type { Rng } from '../../engine/rng.ts'
import { aMoney, money, pct, ratio } from '../text.ts'
import type { Generator } from '../types.ts'

/** Pot and bet sizes that get less round as the tier rises. */
export function potAndBet(rng: Rng, tier: number): { pot: number; bet: number } {
  if (tier === 0) {
    // Round pots and the four sizes worth knowing first: a quarter, a third, half and pot.
    const [pot, bet] = rng.pick([
      [100, 25],
      [200, 50],
      [150, 50],
      [300, 100],
      [100, 50],
      [200, 100],
      [100, 100],
      [200, 200],
    ] as const)
    return { pot, bet }
  }
  if (tier === 1) {
    const pot = rng.pick([60, 120, 240])
    return { pot, bet: Math.round(pot * rng.pick([1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 1])) }
  }
  const pot = rng.int(4, 60) * 5
  const bet = Math.max(
    5,
    Math.round((pot * rng.pick([0.3, 0.4, 0.5, 0.6, 0.75, 0.9, 1, 1.25, 1.5])) / 5) * 5,
  )
  return { pot, bet }
}

/** Unit 4 · Pot odds as a ratio. */
export const potOddsRatioGen: Generator = (rng, tier) => {
  const { pot, bet } = potAndBet(rng, tier)
  const x = potOddsRatio(pot, bet)
  return {
    kind: 'numeric',
    context: `The pot is ${money(pot)}. Villain bets ${money(bet)}.`,
    prompt: 'What **pot odds** are you getting? Answer as x : 1.',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    answer: x,
    tolerance: 0.05,
    unit: 'ratio',
    hint: 'Compare what you could win (the pot plus the bet) with what you must call.',
    solution: [
      {
        text: `You could win the ${money(pot)} pot plus villain's ${money(bet)} bet.`,
        math: `${money(pot)} + ${money(bet)} = ${money(pot + bet)}`,
      },
      {
        text: `You must call ${money(bet)}.`,
        math: `${money(pot + bet)} : ${money(bet)} = ${ratio(x)}`,
      },
    ],
    answerLabel: ratio(x),
  }
}

/** Unit 4 · Required equity: the call as a share of the final pot. */
export const requiredEquityGen: Generator = (rng, tier) => {
  const { pot, bet } = potAndBet(rng, tier)
  const req = requiredEquity(pot, bet)
  const finalPot = pot + bet + bet
  return {
    kind: 'numeric',
    context: `The pot is ${money(pot)}. Villain bets ${money(bet)}.`,
    prompt: 'How much **equity** do you need to call?',
    table: { pot, villainBet: bet, villain: 'hidden', slots: 0 },
    answer: Number((req * 100).toFixed(1)),
    tolerance: tier <= 1 ? 1 : 0.6,
    unit: '%',
    hint: 'Divide your call by the size of the pot after you call.',
    solution: [
      {
        text: 'If you call, the pot will hold the pot, the bet and your call.',
        math: `${money(pot)} + ${money(bet)} + ${money(bet)} = ${money(finalPot)}`,
      },
      {
        text: 'You need to win at least your share of that.',
        math: `${money(bet)} ÷ ${money(finalPot)} = ${pct(req)}`,
      },
    ],
    answerLabel: pct(req),
  }
}

/** Common bet sizes, as a fraction of the pot. Shared by the bet-sizing unit. */
export const SIZES: { label: string; short: string; f: number }[] = [
  { label: 'a third of the pot', short: '⅓ pot', f: 1 / 3 },
  { label: 'half the pot', short: '½ pot', f: 1 / 2 },
  { label: 'two thirds of the pot', short: '⅔ pot', f: 2 / 3 },
  { label: 'three quarters of the pot', short: '¾ pot', f: 3 / 4 },
  { label: 'the size of the pot', short: 'pot', f: 1 },
  { label: 'twice the pot', short: '2× pot', f: 2 },
]

/** Unit 4 · Shortcuts: the equity each common bet size demands. */
export const betSizeShortcuts: Generator = (rng, tier) => {
  const pool = tier === 0 ? SIZES.filter((s) => [1 / 3, 1 / 2, 1].includes(s.f)) : SIZES
  const size = rng.pick(pool)
  const req = size.f / (1 + 2 * size.f)
  const others = rng.shuffle(SIZES.filter((s) => s !== size)).slice(0, 3)
  const options = rng.shuffle([size, ...others].map((s) => pct(s.f / (1 + 2 * s.f))))
  // A pot the bet divides evenly, so the worked numbers give exactly the answer.
  const examplePot = Number.isInteger(100 * size.f) ? 100 : 300
  const exampleBet = Math.round(examplePot * size.f)
  const exampleFinal = examplePot + 2 * exampleBet
  return {
    kind: 'choice',
    context: `Villain bets ${size.label}.`,
    prompt: 'How much **equity** do you need to call?',
    options,
    answer: options.indexOf(pct(req)),
    hint: `Pretend the pot is ${money(examplePot)} and work it out once.`,
    solution: [
      {
        text: `With ${aMoney(examplePot)} pot, the bet is ${money(exampleBet)}, and the pot after your call is ${money(exampleFinal)}.`,
        math: `${exampleBet} ÷ ${exampleFinal} = ${pct(req)}`,
      },
      { text: 'The answer is the same for any pot size, so it’s worth memorizing.' },
    ],
    answerLabel: pct(req),
  }
}
